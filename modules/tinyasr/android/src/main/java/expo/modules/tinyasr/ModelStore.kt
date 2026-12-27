package expo.modules.tinyasr

import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.security.MessageDigest
import java.util.zip.GZIPInputStream

/** A model: its id, the SHA-256 and size of the unpacked file, and where to get it, best first. */
internal data class ModelSpec(val id: String, val size: Long, val sha256: String, val sources: List<Source>) {
  init {
    require(Regex("[a-z0-9-]+").matches(id)) { "bad model id" }
    require(sources.isNotEmpty()) { "no source" }
    require(isSha256(sha256)) { "bad checksum" }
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
  private val downloader: Downloader = Downloader(dir)
) {
  init {
    dir.mkdirs()
  }

  fun file(spec: ModelSpec) = File(dir, "${spec.id}-${spec.sha256.take(8)}.tzf")

  private fun part(spec: ModelSpec, source: Source) = File(dir, "${spec.id}-${source.sha256.take(8)}.gz.part")

  fun isInstalled(spec: ModelSpec) = file(spec).length() == spec.size

  /** Bytes of an unfinished download that the next one goes on from. */
  fun partialBytes(spec: ModelSpec) = spec.sources.maxOf { part(spec, it).length() }

  fun isDownloading(spec: ModelSpec) = downloader.isRunning(spec.id)

  fun cancel(id: String) = downloader.cancel(id)

  fun cancelAll() = downloader.cancelAll()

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
  fun download(spec: ModelSpec, onProgress: (Downloader.Phase, Long, Long) -> Unit) = downloader.run(
    spec.id,
    spec.sources,
    part = { part(spec, it) },
    room = spec.size,
    isDone = { isInstalled(spec) },
    finish = { source, part, job -> install(spec, source, part, job) },
    onProgress = onProgress
  )

  /** Checks and unpacks a complete download. False when its bytes are not the expected ones. */
  private fun install(spec: ModelSpec, source: Source, part: File, job: Downloader.Job): Boolean {
    if (sha256(part, job) != source.sha256) return false
    val tmp = File(dir, file(spec).name + ".tmp")
    try {
      val digest = MessageDigest.getInstance("SHA-256")
      FileOutputStream(tmp).use { out ->
        GZIPInputStream(FileInputStream(part), 64 * 1024).use { input ->
          val buf = ByteArray(64 * 1024)
          while (true) {
            job.check()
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
}
