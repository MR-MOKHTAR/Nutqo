package expo.modules.tinyasr

import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LevelMeterTest {
  private fun tone(loudness: Float, n: Int) = FloatArray(n) { loudness * sin(it * 0.1f) }

  @Test
  fun givesOneLevelForEachStepWhateverThePiecesAre() {
    val meter = LevelMeter(16_000, 0.1)
    for (n in intArrayOf(1_000, 1, 599, 3_200, 100)) meter.add(tone(0.5f, n))
    assertEquals(3, meter.take().size)
    assertEquals(0, meter.take().size)
    meter.add(tone(0.5f, 1_500))
    assertEquals(1, meter.take().size)
  }

  @Test
  fun louderIsHigher() {
    val levels = listOf(0f, 0.01f, 0.1f, 1f).map { loudness ->
      LevelMeter(16_000, 0.1).run { add(tone(loudness, 1_600)); take().single() }
    }
    assertEquals(0.0, levels.first(), 0.0)
    assertEquals(1.0, levels.last(), 0.0)
    assertTrue(levels.zipWithNext().all { (a, b) -> a < b })
  }
}
