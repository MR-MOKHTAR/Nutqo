package expo.modules.tinyasr

import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InterruptedIOException
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.zip.GZIPInputStream

/** One place to get a model from: a gzip file of a known size and SHA-256. */
internal data class ModelSource(val url: String, val size: Long, val sha256: String)

/** A model: its id, the SHA-256 and size of the unpacked file, and where to get it, best first. */
internal data class ModelSpec(val id: String, val size: Long, val sha256: String, val sources: List<ModelSource>) {
  init {
    require(Regex("[a-z0-9-]+").matches(id)) { "bad model id" }
    require(sources.isNotEmpty()) { "no source" }
    require((sources.map { it.sha256 } + sha256).all { Regex("[0-9a-f]{64}").matches(it) }) { "bad checksum" }
  }
}

/**
 * The downloaded models in [dir].
 *
 * A download goes to a `.part` file that stays when it is interrupted, and the next one goes on from
 * there, also after the app was closed. A model only gets its final name once it is complete and its
 * checksum fits.
 */
internal class ModelStore(
  private val dir: File,
  private val connectTimeoutMs: Int = 15_000,
  private val readTimeoutMs: Int = 20_000,
  /** Tries in a row that bring nothing new before giving up. */
  private val maxIdleTries: Int = 8,
  private val sleep: (Long) -> Unit = { Thread.sleep(it) }
) {
  enum class Phase { DOWNLOADING, WAITING, INSTALLING }

  /** A download that can be stopped from another thread. */
  class Job {
    @Volatile
    var cancelled = false
      private set

    @Volatile
    internal var connection: HttpURLConnection? = null

    @Volatile
    internal var thread: Thread? = null

    fun cancel() {
      cancelled = true
      thread?.interrupt()
      // ends a read that waits for a dead connection
      connection?.let { c -> Thread { runCatching { c.disconnect() } }.start() }
    }
  }

  private val running = ConcurrentHashMap<String, Job>()

  init {
    dir.mkdirs()
  }

  fun file(spec: ModelSpec) = File(dir, "${spec.id}-${spec.sha256.take(8)}.tzf")

  private fun part(spec: ModelSpec, source: ModelSource) = File(dir, "${spec.id}-${source.sha256.take(8)}.gz.part")

  fun isInstalled(spec: ModelSpec) = file(spec).length() == spec.size

  /** Bytes of an unfinished download that the next one goes on from. */
  fun partialBytes(spec: ModelSpec) = spec.sources.maxOf { part(spec, it).length() }

  fun isDownloading(spec: ModelSpec) = running.containsKey(spec.id)

  fun cancel(id: String) {
    running[id]?.cancel()
  }

  fun cancelAll() = running.values.forEach { it.cancel() }

  /** Removes the model, unfinished downloads and older versions of it. */
  fun delete(spec: ModelSpec) {
    if (isDownloading(spec)) throw TinyAsrException(TinyAsrException.BUSY, "the model is being downloaded")
    val name = Regex(Regex.escape(spec.id) + "-[0-9a-f]{8}\\.(tzf|tzf\\.tmp|gz\\.part)")
    dir.listFiles()?.filter { name.matches(it.name) }?.forEach { it.delete() }
  }

  /**
   * Downloads and installs a model; blocks until that is done. Throws a [TinyAsrException] with
   * NETWORK, NO_SPACE, CORRUPT, CANCELLED or BUSY. [onProgress] gets the phase and the bytes of the
   * download so far and in all.
   */
  fun download(spec: ModelSpec, onProgress: (Phase, Long, Long) -> Unit) {
    val job = Job()
    var tries = 0
    while (true) {
      val other = running.putIfAbsent(spec.id, job) ?: break
      // one that was told to stop is gone in a moment
      if (!other.cancelled || ++tries > 100) throw TinyAsrException(TinyAsrException.BUSY, "already being downloaded")
      Thread.sleep(50)
    }
    job.thread = Thread.currentThread()
    try {
      if (isInstalled(spec)) return
      download(spec, job, onProgress)
    } catch (e: InterruptedException) {
      throw cancelled(e)
    } catch (e: IOException) {
      if (job.cancelled) throw cancelled(e)
      if (dir.usableSpace < MARGIN) throw noSpace(e)
      throw e
    } finally {
      running.remove(spec.id)
      job.thread = null
      Thread.interrupted() // a cancel that came late must not hit the thread's next work
    }
  }

  private fun download(spec: ModelSpec, job: Job, onProgress: (Phase, Long, Long) -> Unit) {
    // go on with the source that already has the most
    val sources = spec.sources.sortedByDescending { part(spec, it).length() }
    var at = 0
    var idle = 0
    var corrupt = 0
    while (true) {
      if (job.cancelled) throw cancelled()
      val source = sources[at % sources.size]
      val part = part(spec, source)
      val before = part.length()
      val needed = (source.size - before).coerceAtLeast(0) + spec.size + MARGIN
      if (dir.usableSpace < needed) throw noSpace()
      var why: IOException? = null
      try {
        if (before < source.size) fetch(source, part, job) { onProgress(Phase.DOWNLOADING, it, source.size) }
      } catch (e: IOException) {
        if (job.cancelled) throw cancelled(e)
        why = e
      }
      if (part.length() >= source.size) {
        onProgress(Phase.INSTALLING, source.size, source.size)
        if (install(spec, source, part, job)) {
          spec.sources.forEach { part(spec, it).delete() }
          return
        }
        // the bytes are wrong: start over, once, from the next source
        part.delete()
        if (++corrupt == 2) throw TinyAsrException(TinyAsrException.CORRUPT, "the downloaded file is damaged")
        at++
        continue
      }
      if (part.length() > before) {
        idle = 0
      } else {
        idle++
        // a source that keeps failing may be blocked here: try the other one
        if (idle % 2 == 0) at++
      }
      if (idle >= maxIdleTries) throw TinyAsrException(TinyAsrException.NETWORK, why?.message ?: "the connection was lost", why)
      onProgress(Phase.WAITING, part.length(), source.size)
      sleep((1_000L shl idle.coerceAtMost(4)).coerceAtMost(15_000))
    }
  }

  /** Adds what is missing to [part]; what arrived before an error stays. */
  private fun fetch(source: ModelSource, part: File, job: Job, onBytes: (Long) -> Unit) {
    var have = part.length()
    val c = URL(source.url).openConnection() as HttpURLConnection
    job.connection = c
    try {
      c.connectTimeout = connectTimeoutMs
      c.readTimeout = readTimeoutMs
      c.setRequestProperty("Accept-Encoding", "identity")
      if (have > 0) c.setRequestProperty("Range", "bytes=$have-")
      val code = c.responseCode
      if (code == HttpURLConnection.HTTP_OK) {
        // the whole file: also the answer of a server that does not know ranges
        val length = c.getHeaderField("Content-Length")?.toLongOrNull()
        if (length != null && length != source.size) throw IOException("the server sent another file")
        have = 0
      } else if (code == HttpURLConnection.HTTP_PARTIAL) {
        if (c.getHeaderField("Content-Range")?.replace(" ", "") != "bytes$have-${source.size - 1}/${source.size}") {
          throw IOException("the server sent another part")
        }
      } else {
        throw IOException("HTTP $code")
      }
      c.inputStream.use { input ->
        RandomAccessFile(part, "rw").use { out ->
          out.setLength(have)
          out.seek(have)
          val buf = ByteArray(64 * 1024)
          onBytes(have)
          while (true) {
            if (job.cancelled) throw InterruptedIOException("cancelled")
            val n = input.read(buf)
            if (n < 0) break
            if (have + n > source.size) throw IOException("the server sent too much")
            out.write(buf, 0, n)
            have += n
            onBytes(have)
          }
        }
      }
    } finally {
      job.connection = null
      c.disconnect()
    }
  }

  /** Checks and unpacks a complete download. False when its bytes are not the expected ones. */
  private fun install(spec: ModelSpec, source: ModelSource, part: File, job: Job): Boolean {
    if (sha256(FileInputStream(part), job) != source.sha256) return false
    val tmp = File(dir, file(spec).name + ".tmp")
    try {
      val digest = MessageDigest.getInstance("SHA-256")
      FileOutputStream(tmp).use { out ->
        GZIPInputStream(FileInputStream(part), 64 * 1024).use { input ->
          val buf = ByteArray(64 * 1024)
          while (true) {
            if (job.cancelled) throw cancelled()
            val n = input.read(buf)
            if (n < 0) break
            digest.update(buf, 0, n)
            out.write(buf, 0, n)
          }
        }
        out.fd.sync()
      }
      if (hex(digest) != spec.sha256) return false
      if (!tmp.renameTo(file(spec))) throw IOException("cannot rename the model")
      return true
    } finally {
      tmp.delete()
    }
  }

  private fun sha256(stream: FileInputStream, job: Job): String {
    val digest = MessageDigest.getInstance("SHA-256")
    stream.use {
      val buf = ByteArray(64 * 1024)
      while (true) {
        if (job.cancelled) throw cancelled()
        val n = it.read(buf)
        if (n < 0) break
        digest.update(buf, 0, n)
      }
    }
    return hex(digest)
  }

  private fun hex(d: MessageDigest) = d.digest().joinToString("") { "%02x".format(it) }

  private fun cancelled(e: Throwable? = null) = TinyAsrException(TinyAsrException.CANCELLED, "cancelled", e)

  private fun noSpace(e: Throwable? = null) = TinyAsrException(TinyAsrException.NO_SPACE, "not enough free space", e)

  private companion object {
    const val MARGIN = 20L * 1024 * 1024
  }
}
