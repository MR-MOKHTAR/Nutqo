package expo.modules.tinyasr

import kotlin.math.log10

/** Loudness from 0 to 1 of each [seconds] of sound, for the waveform. */
internal class LevelMeter(sampleRate: Int, seconds: Double) {
  private val size = (sampleRate * seconds).toInt().coerceAtLeast(1)
  private var sum = 0.0
  private var n = 0
  private val ready = ArrayList<Double>()

  fun add(pcm: FloatArray, count: Int = pcm.size) {
    for (i in 0 until count) {
      sum += pcm[i] * pcm[i]
      if (++n == size) {
        // in decibels, as loudness is heard: -60 dB is silence, -15 dB a loud voice
        val db = 10 * log10(sum / size + 1e-9)
        ready += ((db + 60) / 45).coerceIn(0.0, 1.0)
        sum = 0.0
        n = 0
      }
    }
  }

  /** What is new since the last call. */
  fun take(): List<Double> = ready.toList().also { ready.clear() }
}
