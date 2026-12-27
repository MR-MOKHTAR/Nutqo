package expo.modules.tinyasr

import java.io.File
import java.io.FileInputStream
import java.io.IOException
import java.io.InterruptedIOException
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap

/** One place to get a file from, with the size and SHA-256 it must have. */
internal data class Source(val url: String, val size: Long, val sha256: String) {
  init {
    require(isSha256(sha256)) { "bad checksum" }
  }
}

/**
 * Downloads files into [dir] over a connection that may break off: what has arrived stays, and the
 * next try goes on from there, also after the app was closed.
 */
internal class Downloader(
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

    /** Throws when the download was told to stop. */
    fun check() {
      if (cancelled) throw TinyAsrException(TinyAsrException.CANCELLED, "cancelled")
    }

    fun cancel() {
      cancelled = true
      thread?.interrupt()
      // ends a read that waits for a dead connection
      connection?.let { c -> Thread { runCatching { c.disconnect() } }.start() }
    }
  }

  private val running = ConcurrentHashMap<String, Job>()

  fun isRunning(id: String) = running.containsKey(id)

  fun cancel(id: String) {
    running[id]?.cancel()
  }

  fun cancelAll() = running.values.forEach { it.cancel() }

  /**
   * Downloads the file [id] from the first of [sources] that works, best first, and hands it to
   * [finish]; blocks until that is done. Throws a [TinyAsrException] with NETWORK, NO_SPACE, CORRUPT,
   * CANCELLED or BUSY.
   *
   * [part]: where the bytes of a source are kept until they are complete.
   * [room]: bytes that [finish] needs besides the download itself.
   * [finish]: false when the bytes are not the expected ones.
   */
  fun run(
    id: String,
    sources: List<Source>,
    part: (Source) -> File,
    room: Long,
    isDone: () -> Boolean,
    finish: (Source, File, Job) -> Boolean,
    onProgress: (Phase, Long, Long) -> Unit
  ) {
    val job = Job()
    var tries = 0
    while (true) {
      val other = running.putIfAbsent(id, job) ?: break
      // one that was told to stop is gone in a moment
      if (!other.cancelled || ++tries > 100) throw TinyAsrException(TinyAsrException.BUSY, "already being downloaded")
      Thread.sleep(50)
    }
    job.thread = Thread.currentThread()
    try {
      if (isDone()) return
      download(sources, part, room, finish, job, onProgress)
    } catch (e: InterruptedException) {
      throw cancelled(e)
    } catch (e: IOException) {
      if (job.cancelled) throw cancelled(e)
      if (dir.usableSpace < MARGIN) throw noSpace(e)
      throw e
    } finally {
      running.remove(id)
      job.thread = null
      Thread.interrupted() // a cancel that came late must not hit the thread's next work
    }
  }

  private fun download(
    all: List<Source>,
    partOf: (Source) -> File,
    room: Long,
    finish: (Source, File, Job) -> Boolean,
    job: Job,
    onProgress: (Phase, Long, Long) -> Unit
  ) {
    // go on with the source that already has the most
    val sources = all.sortedByDescending { partOf(it).length() }
    var at = 0
    var idle = 0
    var corrupt = 0
    while (true) {
      job.check()
      val source = sources[at % sources.size]
      val part = partOf(source)
      val before = part.length()
      val needed = (source.size - before).coerceAtLeast(0) + room + MARGIN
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
        if (finish(source, part, job)) {
          all.forEach { partOf(it).delete() }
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
  private fun fetch(source: Source, part: File, job: Job, onBytes: (Long) -> Unit) {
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

  private fun cancelled(e: Throwable? = null) = TinyAsrException(TinyAsrException.CANCELLED, "cancelled", e)

  private fun noSpace(e: Throwable? = null) = TinyAsrException(TinyAsrException.NO_SPACE, "not enough free space", e)

  private companion object {
    const val MARGIN = 20L * 1024 * 1024
  }
}

internal fun isSha256(s: String) = Regex("[0-9a-f]{64}").matches(s)

internal fun hex(d: MessageDigest) = d.digest().joinToString("") { "%02x".format(it) }

internal fun sha256(file: File, job: Downloader.Job): String {
  val digest = MessageDigest.getInstance("SHA-256")
  FileInputStream(file).use {
    val buf = ByteArray(64 * 1024)
    while (true) {
      job.check()
      val n = it.read(buf)
      if (n < 0) break
      digest.update(buf, 0, n)
    }
  }
  return hex(digest)
}
