package expo.modules.tinyasr

import android.content.Context
import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal class SourceRecord : Record {
  @Field val url: String = ""
  @Field val size: Double = 0.0
  @Field val sha256: String = ""

  fun source() = Source(url, size.toLong(), sha256)
}

internal class ModelRecord : Record {
  @Field val id: String = ""
  @Field val size: Double = 0.0
  @Field val sha256: String = ""
  @Field val sources: List<SourceRecord> = emptyList()

  fun spec() = ModelSpec(id, size.toLong(), sha256, sources.map { it.source() })
}

class TinyAsrModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val store get() = store(context)
  private val made = lazy { Recognizer(context.applicationContext) }
  private val recognizer by made

  @Volatile
  private var liveRunning = false

  override fun definition() = ModuleDefinition {
    Name("TinyAsr")

    Events("onDownload", "onLive", "onLevels", "onFile")

    AsyncFunction("getStatus") Coroutine { models: List<ModelRecord> ->
      withContext(Dispatchers.IO) {
        models.map {
          val spec = it.spec()
          mapOf("id" to spec.id, "installed" to store.isInstalled(spec), "partialBytes" to store.partialBytes(spec).toDouble(), "downloading" to store.isDownloading(spec))
        }
      }
    }

    AsyncFunction("download") Coroutine { model: ModelRecord ->
      blocking {
        store.download(model.spec(), throttled { phase, bytes, total ->
          sendEvent("onDownload", mapOf("id" to model.id, "phase" to phase, "bytes" to bytes, "total" to total))
        })
      }
    }

    /** Stops a download; what has arrived stays for the next one. */
    Function("pauseDownload") { id: String -> store.cancel(id) }

    AsyncFunction("remove") Coroutine { model: ModelRecord ->
      blocking {
        if (recognizer.isBusy) throw TinyAsrException(TinyAsrException.BUSY, "a recognition is running")
        recognizer.release()
        store.delete(model.spec())
      }
    }

    /** Listens until [stop] or until the app leaves the screen; resolves when all of it is recognized. */
    AsyncFunction("live") Coroutine { model: ModelRecord, lang: String ->
      blocking {
        try {
          recognizer.live(
            store.file(model.spec()),
            lang,
            onStart = {
              liveRunning = true
              sendEvent("onLive", mapOf("started" to true))
            },
            onLevels = { sendEvent("onLevels", mapOf("levels" to it)) },
            onText = {
              if (it.append.isNotEmpty() || it.replace != null || it.partial != null) {
                sendEvent("onLive", mapOf("append" to it.append, "replace" to it.replace, "partial" to it.partial))
              }
            }
          )
        } finally {
          liveRunning = false
        }
      }
    }

    AsyncFunction("transcribeFile") Coroutine { model: ModelRecord, lang: String, uri: Uri ->
      blocking {
        recognizer.file(store.file(model.spec()), lang, uri) { text, position, duration, levels ->
          sendEvent("onFile", mapOf("append" to text, "position" to position, "duration" to duration, "levels" to levels))
        }
      }
    }

    Function("stop") { recognizer.stop() }

    // Android gives a background app only silence from the microphone
    OnActivityEntersBackground { if (liveRunning) recognizer.stop() }

    // also when the app reloads itself to change its language
    OnDestroy {
      shared?.cancelAll()
      if (made.isInitialized()) {
        recognizer.stop()
        recognizer.release()
      }
    }
  }

  private companion object {
    // one for the whole process, so that a reloaded app knows of a download that is just stopping
    private var shared: ModelStore? = null

    // kept out of cloud backups: they are large and can be downloaded again
    @Synchronized
    private fun store(context: Context) = shared ?: ModelStore(File(context.noBackupFilesDir, "models")).also { shared = it }
  }
}

/** Passes the progress of a download on, but only as often as a progress bar needs it. */
internal fun throttled(send: (phase: String, bytes: Double, total: Double) -> Unit): (Downloader.Phase, Long, Long) -> Unit {
  var last = 0L
  var lastPhase: Downloader.Phase? = null
  return { phase, bytes, total ->
    val now = System.nanoTime() / 1_000_000
    if (phase != lastPhase || now - last >= 200) {
      last = now
      lastPhase = phase
      send(phase.name.lowercase(), bytes.toDouble(), total.toDouble())
    }
  }
}

/** Runs blocking work off the main thread and gives its failures the codes the app knows. */
internal suspend fun <T> blocking(body: () -> T): T = withContext(Dispatchers.IO) {
  try {
    body()
  } catch (e: TinyAsrException) {
    throw CodedException(e.code, e.message, e)
  } catch (e: IOException) {
    throw CodedException("storage", e.message, e)
  }
}
