package expo.modules.tinyasr

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import java.nio.Buffer
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Reads the sound of any audio or video file the phone can play, as mono samples. */
internal class AudioDecoder(context: Context, uri: Uri) : AutoCloseable {
  private val extractor = MediaExtractor()
  private val format: MediaFormat

  /** 0 when the file does not say. */
  val durationSeconds: Double

  init {
    try {
      try {
        extractor.setDataSource(context, uri, null)
      } catch (e: Exception) {
        throw TinyAsrException(TinyAsrException.UNREADABLE, "cannot open the file: ${e.message}", e)
      }
      val track = (0 until extractor.trackCount).firstOrNull {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
      } ?: throw TinyAsrException(TinyAsrException.NO_AUDIO, "the file has no sound")
      extractor.selectTrack(track)
      format = extractor.getTrackFormat(track)
      durationSeconds = if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) / 1e6 else 0.0
    } catch (e: Throwable) {
      extractor.release()
      throw e
    }
  }

  /** Calls [onPcm] with each run of mono samples, their count and their rate, until it returns false. */
  fun decode(onPcm: (FloatArray, Int, Int) -> Boolean) {
    val codec = try {
      MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
    } catch (e: Exception) {
      throw TinyAsrException(TinyAsrException.UNREADABLE, "no decoder for this file", e)
    }
    try {
      codec.configure(format, null, null, 0)
      codec.start()
      run(codec, onPcm)
      codec.stop()
    } catch (e: MediaCodec.CodecException) {
      throw TinyAsrException(TinyAsrException.UNREADABLE, "cannot decode the file: ${e.diagnosticInfo}", e)
    } finally {
      codec.release()
    }
  }

  private fun run(codec: MediaCodec, onPcm: (FloatArray, Int, Int) -> Boolean) {
    val info = MediaCodec.BufferInfo()
    var inputDone = false
    var out = codec.outputFormat
    var mono = FloatArray(0)
    while (true) {
      if (!inputDone) {
        val i = codec.dequeueInputBuffer(if (inputDone) 0 else 5_000)
        if (i >= 0) {
          val n = extractor.readSampleData(codec.getInputBuffer(i)!!, 0)
          if (n < 0) {
            codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
            inputDone = true
          } else {
            codec.queueInputBuffer(i, 0, n, extractor.sampleTime, 0)
            extractor.advance()
          }
        }
      }
      val o = codec.dequeueOutputBuffer(info, 5_000)
      if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
        out = codec.outputFormat
      } else if (o >= 0) {
        if (info.size > 0) {
          val b = codec.getOutputBuffer(o)!!
          // as a plain Buffer: ByteBuffer's own versions of these are missing before Android 10
          (b as Buffer).position(info.offset)
          (b as Buffer).limit(info.offset + info.size)
          val channels = out.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
          val encoding = if (out.containsKey(MediaFormat.KEY_PCM_ENCODING)) out.getInteger(MediaFormat.KEY_PCM_ENCODING) else AudioFormat.ENCODING_PCM_16BIT
          val frames = info.size / (bytesPerSample(encoding) * channels)
          if (mono.size < frames) mono = FloatArray(frames)
          mixDown(b.order(ByteOrder.nativeOrder()), encoding, channels, frames, mono)
          val goOn = onPcm(mono, frames, out.getInteger(MediaFormat.KEY_SAMPLE_RATE))
          codec.releaseOutputBuffer(o, false)
          if (!goOn) return
        } else {
          codec.releaseOutputBuffer(o, false)
        }
        if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
      }
    }
  }

  override fun close() = extractor.release()

  internal companion object {
    fun bytesPerSample(encoding: Int) = when (encoding) {
      AudioFormat.ENCODING_PCM_8BIT -> 1
      AudioFormat.ENCODING_PCM_16BIT -> 2
      AudioFormat.ENCODING_PCM_24BIT_PACKED -> 3
      AudioFormat.ENCODING_PCM_32BIT, AudioFormat.ENCODING_PCM_FLOAT -> 4
      else -> throw TinyAsrException(TinyAsrException.UNREADABLE, "unknown sample format $encoding")
    }

    fun mixDown(b: ByteBuffer, encoding: Int, channels: Int, frames: Int, out: FloatArray) {
      for (f in 0 until frames) {
        var sum = 0f
        repeat(channels) {
          sum += when (encoding) {
            AudioFormat.ENCODING_PCM_8BIT -> ((b.get().toInt() and 0xff) - 128) / 128f
            AudioFormat.ENCODING_PCM_16BIT -> b.short / 32768f
            AudioFormat.ENCODING_PCM_24BIT_PACKED -> {
              val low = (b.get().toInt() and 0xff) or ((b.get().toInt() and 0xff) shl 8)
              (low or (b.get().toInt() shl 16)) / 8388608f
            }
            AudioFormat.ENCODING_PCM_32BIT -> b.int / 2147483648f
            else -> b.float
          }
        }
        out[f] = sum / channels
      }
    }
  }
}
