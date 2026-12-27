package expo.modules.tinyasr

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import kotlin.math.sqrt

/** The microphone as mono samples in short runs. */
internal class Microphone private constructor(private val record: AudioRecord) : AutoCloseable {
  val sampleRate = record.sampleRate
  private val shorts = ShortArray(sampleRate / 10)

  /** Reads 0.1 s into a new array. */
  fun read(): FloatArray {
    var n = 0
    while (n < shorts.size) {
      val r = record.read(shorts, n, shorts.size - n)
      if (r <= 0) throw TinyAsrException(TinyAsrException.MICROPHONE, "the microphone stopped ($r)")
      n += r
    }
    return FloatArray(n) { shorts[it] / 32768f }
  }

  override fun close() {
    runCatching { record.stop() }
    record.release()
  }

  companion object {
    /** Opens and starts the microphone. The app must have the permission already. */
    @SuppressLint("MissingPermission")
    fun open(): Microphone {
      // the engine works at 16 kHz; only 44.1 kHz is promised to work everywhere
      for (rate in intArrayOf(16_000, 48_000, 44_100)) {
        val min = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (min <= 0) continue
        val record = try {
          // two seconds of room, so that a busy phone loses nothing
          AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min, rate * 2 * 2))
        } catch (e: Exception) {
          continue
        }
        if (record.state == AudioRecord.STATE_INITIALIZED) {
          runCatching { record.startRecording() }
          if (record.recordingState == AudioRecord.RECORDSTATE_RECORDING) return Microphone(record)
        }
        record.release()
      }
      throw TinyAsrException(TinyAsrException.MICROPHONE, "cannot open the microphone")
    }

    /** Loudness from 0 to 1 for the level meter. */
    fun level(pcm: FloatArray): Double {
      var sum = 0.0
      for (x in pcm) sum += x * x
      return (sqrt(sum / pcm.size.coerceAtLeast(1)) * 6).coerceAtMost(1.0)
    }
  }
}
