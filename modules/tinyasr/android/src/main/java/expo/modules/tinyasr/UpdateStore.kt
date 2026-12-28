package expo.modules.tinyasr

import java.io.File
import java.io.IOException

/** Newer versions of the app itself, kept in [dir] until Android has installed them. */
internal class UpdateStore(
  private val dir: File,
  private val downloader: Downloader = Downloader(dir),
  /** Throws when a complete file is not something that Android could install over this app. */
  private val inspect: (File) -> Unit
) {
  init {
    dir.mkdirs()
  }

  fun file(source: Source) = File(dir, "scribely-${source.sha256.take(8)}.apk")

  private fun part(source: Source) = File(dir, file(source).name + ".part")

  fun isReady(source: Source) = file(source).length() == source.size

  fun partialBytes(source: Source) = part(source).length()

  /** Drops the files of every other version; null: of all. */
  fun keepOnly(source: Source?) {
    val keep = source?.let { setOf(file(it).name, part(it).name) } ?: emptySet()
    dir.listFiles()?.filter { it.name !in keep }?.forEach { it.delete() }
  }

  /** Blocks until the file is there and checked; fails like [Downloader.run]. */
  fun download(source: Source, onProgress: (Downloader.Phase, Long, Long) -> Unit) = downloader.run(
    ID,
    listOf(source),
    part = ::part,
    room = 0,
    isDone = { isReady(source) },
    finish = { _, part, job -> finish(source, part, job) },
    onProgress = onProgress
  )

  fun cancel() = downloader.cancel(ID)

  private fun finish(source: Source, part: File, job: Downloader.Job): Boolean {
    if (sha256(part, job) != source.sha256) return false
    val file = file(source)
    if (!part.renameTo(file)) throw IOException("cannot rename the update")
    try {
      inspect(file)
    } catch (e: TinyAsrException) {
      file.delete()
      throw e
    }
    return true
  }

  private companion object {
    const val ID = "update"
  }
}
