package expo.modules.tinyasr

import java.io.ByteArrayOutputStream
import java.io.File
import java.security.MessageDigest
import java.util.Random
import java.util.zip.GZIPOutputStream
import kotlin.concurrent.thread
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class ModelStoreTest {
  @get:Rule
  val folder = TemporaryFolder()

  private val raw = ByteArray(300_000).also { Random(1).nextBytes(it) }
  private val gz = ByteArrayOutputStream().also { o -> GZIPOutputStream(o).use { it.write(raw) } }.toByteArray()

  private fun sha(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b).joinToString("") { "%02x".format(it) }

  private lateinit var dir: File
  private lateinit var server: TestServer
  private lateinit var mirror: TestServer
  private val sleeps = mutableListOf<Long>()

  @Before
  fun start() {
    dir = folder.newFolder("models")
    server = TestServer(gz)
    mirror = TestServer(gz)
  }

  @After
  fun stop() {
    server.close()
    mirror.close()
  }

  private fun store() = ModelStore(dir, Downloader(dir, 2_000, 2_000, sleep = { sleeps += it }))

  private fun spec(vararg servers: TestServer) = ModelSpec("fa", raw.size.toLong(), sha(raw), servers.map { Source(it.url, gz.size.toLong(), sha(gz)) })

  private fun failure(body: () -> Unit): String {
    try {
      body()
    } catch (e: TinyAsrException) {
      return e.code
    }
    fail("no error")
    return ""
  }

  @Test
  fun downloadsAndUnpacks() {
    val seen = mutableListOf<Pair<Downloader.Phase, Long>>()
    val s = store()
    s.download(spec(server)) { phase, bytes, _ -> seen += phase to bytes }
    assertTrue(s.isInstalled(spec(server)))
    assertArrayEquals(raw, s.file(spec(server)).readBytes())
    assertEquals(1, dir.list()!!.size)
    assertEquals(Downloader.Phase.INSTALLING to gz.size.toLong(), seen.last())
  }

  @Test
  fun goesOnAfterEachBrokenConnection() {
    server.cutAfter = 70_000
    store().download(spec(server)) { _, _, _ -> }
    assertArrayEquals(raw, store().file(spec(server)).readBytes())
    // every request started where the last one ended
    assertEquals(listOf(0, 70_000, 140_000, 210_000, 280_000), server.starts)
  }

  @Test
  fun goesOnAfterTheAppWasClosed() {
    val s = store()
    server.cutAfter = 100_000
    server.hang = true
    val t = thread { assertEquals("cancelled", failure { s.download(spec(server)) { _, _, _ -> } }) }
    while (s.partialBytes(spec(server)) < 100_000) Thread.sleep(5)
    assertEquals("busy", failure { s.delete(spec(server)) })
    s.cancel("fa")
    t.join(5_000)
    assertFalse("a cancel must not wait for the timeout", t.isAlive)
    assertFalse(s.isDownloading(spec(server)))

    server.cutAfter = Int.MAX_VALUE
    server.hang = false
    val next = store()
    assertEquals(100_000L, next.partialBytes(spec(server)))
    next.download(spec(server)) { _, _, _ -> }
    assertTrue(next.isInstalled(spec(server)))
    assertEquals(listOf(0, 100_000), server.starts)
  }

  @Test
  fun canBeStartedAgainRightAfterACancel() {
    val s = store()
    server.cutAfter = 100_000
    server.hang = true
    val t = thread { assertEquals("cancelled", failure { s.download(spec(server)) { _, _, _ -> } }) }
    while (s.partialBytes(spec(server)) < 100_000) Thread.sleep(5)
    assertEquals("busy", failure { s.download(spec(server)) { _, _, _ -> } })
    s.cancelAll()
    server.cutAfter = Int.MAX_VALUE
    server.hang = false
    s.download(spec(server)) { _, _, _ -> }
    assertTrue(s.isInstalled(spec(server)))
    t.join(5_000)
  }

  @Test
  fun startsOverWithAServerWithoutRanges() {
    server.cutAfter = 100_000
    server.beforeRequest = { n ->
      if (n == 2) {
        ranges = false
        cutAfter = Int.MAX_VALUE
      }
    }
    val s = store()
    s.download(spec(server)) { _, _, _ -> }
    assertEquals(listOf(0, 100_000), server.starts)
    assertArrayEquals(raw, s.file(spec(server)).readBytes())
  }

  @Test
  fun givesUpWithoutLosingWhatArrived() {
    val s = store()
    server.cutAfter = 50_000
    server.beforeRequest = { n -> if (n == 3) status = 503 }
    assertEquals("network", failure { s.download(spec(server)) { _, _, _ -> } })
    assertEquals(100_000L, s.partialBytes(spec(server)))
    assertTrue(sleeps.isNotEmpty() && sleeps.all { it in 1_000..15_000 })
  }

  @Test
  fun usesTheOtherSourceWhenOneIsBlocked() {
    server.status = 403
    store().download(spec(server, mirror)) { _, _, _ -> }
    assertTrue(store().isInstalled(spec(server, mirror)))
    assertEquals(listOf(0), mirror.starts)
  }

  @Test
  fun refusesDamagedFiles() {
    server.body = gz.clone().also { it[1_000] = (it[1_000] + 1).toByte() }
    assertEquals("corrupt", failure { store().download(spec(server)) { _, _, _ -> } })
    assertEquals(0, dir.list()!!.size)
    // a good mirror saves it
    store().download(spec(server, mirror)) { _, _, _ -> }
    assertTrue(store().isInstalled(spec(server, mirror)))
  }

  @Test
  fun ignoresALoginPageOfTheNetwork() {
    server.body = "<html>log in</html>".toByteArray()
    assertEquals("network", failure { store().download(spec(server)) { _, _, _ -> } })
    assertEquals(0L, store().partialBytes(spec(server)))
  }

  @Test
  fun deletesTheModelAndItsLeftovers() {
    val s = store()
    s.download(spec(server)) { _, _, _ -> }
    File(dir, "fa-00000000.gz.part").writeText("old")
    File(dir, "fas-00000000.tzf").writeText("another model")
    s.delete(spec(server))
    assertFalse(s.isInstalled(spec(server)))
    assertEquals(listOf("fas-00000000.tzf"), dir.list()!!.toList())
  }
}
