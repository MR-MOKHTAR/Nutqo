package expo.modules.tinyasr

import android.content.Context
import android.net.Uri
import java.io.File
import java.util.concurrent.Callable
import java.util.concurrent.ExecutionException
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.zip.GZIPInputStream

/** Text that changed: [append] goes after the final text, [replace] in place of it, [partial] is not final yet. */
internal class LiveUpdate(val append: String, val replace: String?, val partial: String?)

/**
 * Runs the engine: one recognition at a time, on a thread of its own, with the last model kept loaded.
 */
internal class Recognizer(private val context: Context) {
  private val executor = Executors.newSingleThreadExecutor { Thread(it, "tinyasr") }
  private var threads = 0
  private var model = 0L
  private var modelFile: File? = null

  @Volatile
  private var stop: (() -> Unit)? = null
  private val claim = Any()

  val isBusy get() = stop != null

  /** Ends the recognition that runs, if any: live, what was said until now is still recognized. */
  fun stop() {
    stop?.invoke()
  }

  /** Frees the loaded model, unless it is in use. */
  fun release() {
    if (!isBusy) executor.execute { if (!isBusy) free() }
  }

  /**
   * Recognizes the microphone until [stop]; blocks. [onLevels] gets the loudness of each 0.05 s,
   * [onText] each change, [onStart] is called when the microphone is open.
   */
  fun live(modelFile: File, lang: String, onStart: () -> Unit, onLevels: (List<Double>) -> Unit, onText: (LiveUpdate) -> Unit) =
    live(modelFile, lang, { Microphone.open().let { m -> Source(m.sampleRate, m::read, m::close) } }, onStart, onLevels, onText)

  /** Where live sound comes from; tests give a recording. [read] returns null at the end. */
  class Source(val sampleRate: Int, val read: () -> FloatArray?, val close: () -> Unit)

  fun live(modelFile: File, lang: String, open: () -> Source, onStart: () -> Unit, onLevels: (List<Double>) -> Unit, onText: (LiveUpdate) -> Unit) {
    var stopped = false
    val flag = object {
      @Volatile
      var on = false
    }
    claimed({ flag.on = true }) {
      // loading first: nothing said after "listening" shows is lost
      load(modelFile)
      val source = open()
      val queue = LinkedBlockingQueue<FloatArray>()
      val end = FloatArray(0)
      var failure: Throwable? = null
      val recorder = Thread({
        val meter = LevelMeter(source.sampleRate, 0.05)
        try {
          while (!flag.on) {
            val pcm = source.read() ?: break
            meter.add(pcm)
            onLevels(meter.take())
            queue.put(pcm)
          }
        } catch (e: Throwable) {
          failure = e
        } finally {
          source.close()
          queue.put(end)
        }
      }, "tinyasr-mic")
      var live = 0L
      try {
        live = NativeEngine.liveNew(model, lang, source.sampleRate, NativeEngine.isSlowDevice())
        recorder.start()
        onStart()
        while (!stopped) {
          // all that has come in meanwhile, in one go
          val runs = mutableListOf(queue.take())
          queue.drainTo(runs)
          stopped = runs.last() === end
          val pcm = FloatArray(runs.sumOf { it.size })
          var at = 0
          for (r in runs) {
            r.copyInto(pcm, at)
            at += r.size
          }
          if (at > 0) onText(update(NativeEngine.livePush(live, pcm, at)))
        }
        onText(update(NativeEngine.liveFinish(live)))
      } finally {
        flag.on = true
        if (recorder.state == Thread.State.NEW) source.close() else recorder.join()
        NativeEngine.liveFree(live)
      }
      failure?.let { throw it }
    }
  }

  /**
   * Recognizes a recording; blocks. [onText] gets each new piece, with the seconds recognized so far,
   * the length of the recording (0 when unknown) and the loudness of each further 0.1 s. Throws CANCELLED after [stop].
   */
  fun file(modelFile: File, lang: String, uri: Uri, onText: (String, Double, Double, List<Double>) -> Unit) {
    val flag = object {
      @Volatile
      var on = false
    }
    claimed({ flag.on = true }) {
      AudioDecoder(context, uri).use { decoder ->
        load(modelFile)
        var file = 0L
        var rate = 0
        var meter: LevelMeter? = null
        try {
          val drain = {
            while (!flag.on) {
              val piece = NativeEngine.fileNext(file) ?: break
              onText(piece, NativeEngine.filePosition(file).toDouble(), decoder.durationSeconds, emptyList())
            }
          }
          var waiting = 0
          decoder.decode { pcm, n, sampleRate ->
            if (file == 0L) {
              rate = sampleRate
              meter = LevelMeter(sampleRate, 0.1)
              file = NativeEngine.fileNew(model, lang, sampleRate)
            } else if (sampleRate != rate) {
              throw TinyAsrException(TinyAsrException.UNREADABLE, "the sample rate changes inside the file")
            }
            NativeEngine.filePush(file, pcm, n)
            meter?.add(pcm, n)
            waiting += n
            // asking after every few milliseconds of sound would only cost time
            if (waiting >= rate) {
              waiting = 0
              drain()
              onText("", NativeEngine.filePosition(file).toDouble(), decoder.durationSeconds, meter?.take().orEmpty())
            }
            !flag.on
          }
          if (file == 0L && !flag.on) throw TinyAsrException(TinyAsrException.NO_AUDIO, "the file has no sound")
          if (!flag.on) {
            NativeEngine.fileFinish(file)
            drain()
            onText("", decoder.durationSeconds, decoder.durationSeconds, meter?.take().orEmpty())
          }
        } finally {
          NativeEngine.fileFree(file)
        }
      }
      if (flag.on) throw TinyAsrException(TinyAsrException.CANCELLED, "cancelled")
    }
  }

  private fun update(a: Array<String?>) = LiveUpdate(a[0] ?: "", a[1], a[2])

  /** Runs [body] on the engine's thread as the one recognition; [onStop] is what [stop] does to it. */
  private fun claimed(onStop: () -> Unit, body: () -> Unit) {
    synchronized(claim) {
      if (isBusy) throw TinyAsrException(TinyAsrException.BUSY, "another recognition is running")
      stop = onStop
    }
    try {
      executor.submit(Callable { body() }).get()
    } catch (e: ExecutionException) {
      val cause = e.cause ?: e
      throw cause as? TinyAsrException ?: TinyAsrException(TinyAsrException.ENGINE, cause.message ?: cause.toString(), cause)
    } finally {
      stop = null
    }
  }

  private fun load(file: File) {
    if (model != 0L && modelFile == file) return
    free()
    if (!file.exists()) throw TinyAsrException(TinyAsrException.NOT_INSTALLED, "the model is not on this phone")
    if (threads == 0) threads = NativeEngine.prepareThread()
    model = NativeEngine.loadModel(file.path, asset("silero_vad.onnx").path, asset("tinypar.tpar").path, threads)
    modelFile = file
  }

  private fun free() {
    if (model != 0L) NativeEngine.freeModel(model)
    model = 0L
    modelFile = null
  }

  /** A helper model that comes inside the app, unpacked on first use after each install or update. */
  private fun asset(name: String): File {
    val version = context.packageManager.getPackageInfo(context.packageName, 0).lastUpdateTime
    val file = File(context.noBackupFilesDir, "tinyasr/$version-$name")
    if (!file.exists()) {
      file.parentFile!!.mkdirs()
      file.parentFile!!.listFiles()?.filter { it.name.endsWith("-$name") }?.forEach { it.delete() }
      val tmp = File(file.path + ".tmp")
      GZIPInputStream(context.assets.open("tinyasr/$name.gzip")).use { input -> tmp.outputStream().use { input.copyTo(it) } }
      if (!tmp.renameTo(file)) throw TinyAsrException(TinyAsrException.ENGINE, "cannot unpack $name")
    }
    return file
  }
}
