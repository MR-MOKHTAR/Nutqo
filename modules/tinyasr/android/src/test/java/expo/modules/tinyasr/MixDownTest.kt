package expo.modules.tinyasr

import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.junit.Assert.assertEquals
import org.junit.Test

class MixDownTest {
  // values of android.media.AudioFormat, which plain JVM tests do not have
  private val pcm16 = 2
  private val pcmFloat = 4
  private val pcm24 = 21

  private fun mix(encoding: Int, channels: Int, frames: Int, fill: ByteBuffer.() -> Unit): List<Float> {
    val b = ByteBuffer.allocate(64).order(ByteOrder.LITTLE_ENDIAN)
    b.fill()
    b.flip()
    return FloatArray(frames).also { AudioDecoder.mixDown(b, encoding, channels, frames, it) }.toList()
  }

  @Test
  fun stereoBecomesMono() {
    assertEquals(listOf(0.25f, -0.5f), mix(pcm16, 2, 2) { putShort(16384).putShort(0).putShort(-16384).putShort(-16384) })
  }

  @Test
  fun otherSampleFormats() {
    assertEquals(listOf(0.5f, -0.5f), mix(pcm24, 1, 2) { put(0).put(0).put(0x40).put(0).put(0).put(0xC0.toByte()) })
    assertEquals(listOf(0.125f), mix(pcmFloat, 1, 1) { putFloat(0.125f) })
  }
}
