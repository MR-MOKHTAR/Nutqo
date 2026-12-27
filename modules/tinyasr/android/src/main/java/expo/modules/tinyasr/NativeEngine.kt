package expo.modules.tinyasr

/**
 * The functions of engine/nutqo/src/jni_api.rs.
 *
 * Handles are native pointers: use each one on one thread at a time and free it once.
 * Failures come as [RuntimeException].
 */
internal object NativeEngine {
  init {
    System.loadLibrary("nutqo_engine")
  }

  /** Pins the calling thread to the fast cores; returns how many threads to load models with. */
  @JvmStatic external fun prepareThread(): Int
  @JvmStatic external fun isSlowDevice(): Boolean

  @JvmStatic external fun loadModel(asr: String, vad: String, para: String, threads: Int): Long
  @JvmStatic external fun modelLanguages(model: Long): String
  @JvmStatic external fun freeModel(model: Long)

  @JvmStatic external fun liveNew(model: Long, lang: String, sampleRate: Int, lowCpu: Boolean): Long
  /** `[text to append, whole text or null, unfinished text or null]` */
  @JvmStatic external fun livePush(live: Long, pcm: FloatArray, n: Int): Array<String?>
  @JvmStatic external fun liveFinish(live: Long): Array<String?>
  @JvmStatic external fun liveFree(live: Long)

  @JvmStatic external fun fileNew(model: Long, lang: String, sampleRate: Int): Long
  @JvmStatic external fun filePush(file: Long, pcm: FloatArray, n: Int)
  @JvmStatic external fun fileFinish(file: Long)
  /** The next piece of text; null when more audio is needed, or at the end after [fileFinish]. */
  @JvmStatic external fun fileNext(file: Long): String?
  /** Seconds of audio recognized so far. */
  @JvmStatic external fun filePosition(file: Long): Float
  @JvmStatic external fun fileFree(file: Long)
}
