package expo.modules.tinyasr

import android.net.Uri
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import kotlin.concurrent.thread
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The whole native side on a device: real downloads, real files, real speech.
 *
 * Needs src/androidTest/assets with catalog.json and clips named <lang>-<n>.<format>; CI puts them
 * there. Transcripts go to the log under the tag NUTQO, where scripts/wer.py's input is taken from.
 */
@RunWith(AndroidJUnit4::class)
class DeviceTest {
  private val context = InstrumentationRegistry.getInstrumentation().targetContext
  private val assets = InstrumentationRegistry.getInstrumentation().context.assets
  private val dir = File(context.noBackupFilesDir, "test-models")
  private val store = ModelStore(dir)
  private lateinit var specs: Map<String, ModelSpec>

  @Before
  fun setUp() {
    val models = JSONObject(assets.open("catalog.json").reader().readText()).getJSONArray("models")
    specs = (0 until models.length()).map { models.getJSONObject(it) }.associate { m ->
      val sources = m.getJSONArray("sources")
      val all = (0 until sources.length()).map { sources.getJSONObject(it) }.map { ModelSource(it.getString("url"), it.getLong("size"), it.getString("sha256")) }
      m.getString("id") to ModelSpec(m.getString("id"), m.getLong("size"), m.getString("sha256"), all)
    }
  }

  private fun installed(lang: String): File {
    val spec = specs.getValue(lang)
    if (!store.isInstalled(spec)) store.download(spec) { _, _, _, _ -> }
    return store.file(spec)
  }

  private fun clip(name: String) = File(context.cacheDir, name).also { f -> assets.open(name).use { i -> f.outputStream().use { i.copyTo(it) } } }

  private fun code(body: () -> Unit): String {
    try {
      body()
    } catch (e: TinyAsrException) {
      return e.code
    }
    fail("no error")
    return ""
  }

  @Test
  fun downloadGoesOnWhereItWasStopped() {
    val spec = specs.getValue("fa")
    store.delete(spec)
    var stoppedAt = 0L
    val failure = code {
      store.download(spec) { _, bytes, _ ->
        if (bytes > 5_000_000 && stoppedAt == 0L) {
          stoppedAt = System.nanoTime()
          store.cancel(spec.id)
        }
      }
    }
    assertEquals("cancelled", failure)
    assertTrue("a stop must be quick", System.nanoTime() - stoppedAt < 2_000_000_000)
    val part = store.partialBytes(spec)
    assertTrue(part > 5_000_000)

    var first = -1L
    ModelStore(dir).download(spec) { _, bytes, _ -> if (first < 0) first = bytes }
    assertEquals(part, first)
    assertTrue(store.isInstalled(spec))
    assertEquals(0L, store.partialBytes(spec))
  }

  @Test
  fun recognizesFilesOfManyKinds() {
    val recognizer = Recognizer(context)
    for (lang in listOf("fa", "ar")) {
      val model = installed(lang)
      for (name in assets.list("")!!.filter { it.startsWith("$lang-") }.sorted()) {
        val text = StringBuilder()
        var duration = 0.0
        var levels = 0
        val t = System.nanoTime()
        recognizer.file(model, lang, Uri.fromFile(clip(name))) { piece, _, d, l ->
          levels += l.size
          text.append(piece)
          duration = d
        }
        Log.i("NUTQO", "file\t$name\t${text.toString().replace('\n', ' ')}")
        Log.i("NUTQO", "time\t$name\t%.1f s of audio in %.2f s".format(duration, (System.nanoTime() - t) / 1e9))
        assertTrue(name, text.isNotBlank())
        assertEquals("$name: the waveform is as long as the file", duration * 10, levels.toDouble(), 3.0)
      }
    }
    recognizer.release()
  }

  @Test
  fun recognizesLiveSound() {
    val recognizer = Recognizer(context)
    for (lang in listOf("fa", "ar")) {
      val model = installed(lang)
      for (n in 0..1) {
        // a recording in place of the microphone, at a rate the engine has to convert; it comes about
        // three times as fast as speech
        val runs = mutableListOf<FloatArray>()
        AudioDecoder(context, Uri.fromFile(clip("$lang-$n.mp3"))).use { d -> d.decode { pcm, count, rate -> assertEquals(44_100, rate); runs += pcm.copyOf(count); true } }
        val sound = runs.iterator()
        var final = ""
        var partials = 0
        var started = false
        recognizer.live(model, lang, { Recognizer.Source(44_100, { Thread.sleep(8); if (sound.hasNext()) sound.next() else null }, {}) }, { started = true }, {}) { u ->
          final = (u.replace ?: final) + u.append
          if (!u.partial.isNullOrEmpty()) partials++
        }
        Log.i("NUTQO", "live\t$lang-$n.mp3\t${final.replace('\n', ' ')}")
        assertTrue(started)
        assertTrue("text must show while speaking", partials > 0)
        assertTrue(final.isNotBlank())
      }
    }
    recognizer.release()
  }

  @Test
  fun stopsAndRefusesASecondRecognition() {
    val recognizer = Recognizer(context)
    val model = installed("fa")
    val long = Uri.fromFile(clip("fa-0.wav"))
    val other = Uri.fromFile(clip("fa-1.mp3"))
    var first: Throwable? = null
    var second: Throwable? = null
    // the second one is tried while the first is surely at work: from inside it
    val t = thread {
      first = runCatching {
        recognizer.file(model, "fa", long) { _, _, _, _ ->
          if (second == null) {
            second = runCatching { recognizer.file(model, "fa", other) { _, _, _, _ -> } }.exceptionOrNull() ?: AssertionError("no error")
            recognizer.stop()
          }
        }
      }.exceptionOrNull()
    }
    t.join(30_000)
    assertEquals("busy", (second as? TinyAsrException)?.code ?: second.toString())
    assertEquals("cancelled", (first as? TinyAsrException)?.code ?: first.toString())
    assertFalse(recognizer.isBusy)
  }

  @Test
  fun saysWhatIsWrongWithAFile() {
    val recognizer = Recognizer(context)
    val model = installed("fa")
    val junk = File(context.cacheDir, "junk.mp3").apply { writeText("not a recording") }
    assertEquals("unreadable", code { recognizer.file(model, "fa", Uri.fromFile(junk)) { _, _, _, _ -> } })
    assertEquals("no-audio", code { recognizer.file(model, "fa", Uri.fromFile(clip("silent-film.mp4"))) { _, _, _, _ -> } })
    assertEquals("not-installed", code { recognizer.file(File(dir, "none.tzf"), "fa", Uri.fromFile(clip("fa-0.wav"))) { _, _, _, _ -> } })
    val broken = File(dir, "broken.tzf").apply { writeText("not a model") }
    assertEquals("engine", code { recognizer.file(broken, "fa", Uri.fromFile(clip("fa-0.wav"))) { _, _, _, _ -> } })
    // and none of that keeps it from working
    recognizer.file(model, "fa", Uri.fromFile(clip("fa-0.wav"))) { _, _, _, _ -> }
  }
}
