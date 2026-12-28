package expo.modules.tinyasr

import java.io.File
import java.security.MessageDigest
import java.util.Random
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class UpdateStoreTest {
  @get:Rule
  val folder = TemporaryFolder()

  private val apk = ByteArray(300_000).also { Random(2).nextBytes(it) }
  private val server = TestServer(apk)
  private val dir by lazy { File(folder.root, "updates") }
  private val source = Source(server.url, apk.size.toLong(), sha(apk))

  private fun sha(b: ByteArray) = hex(MessageDigest.getInstance("SHA-256").apply { update(b) })

  private fun store(inspect: (File) -> Unit = {}) = UpdateStore(dir, Downloader(dir, 2_000, 2_000, sleep = {}), inspect)

  private fun failure(body: () -> Unit) = assertThrows(TinyAsrException::class.java, body).code

  @After
  fun stop() = server.close()

  @Test
  fun goesOnAfterEachBrokenConnection() {
    server.cutAfter = 120_000
    store().download(source) { _, _, _ -> }
    assertTrue(store().isReady(source))
    assertArrayEquals(apk, store().file(source).readBytes())
    assertEquals(listOf(0, 120_000, 240_000), server.starts)
  }

  @Test
  fun refusesAFileWithAnotherChecksum() {
    server.body = apk.clone().also { it[5] = (it[5] + 1).toByte() }
    assertEquals("corrupt", failure { store().download(source) { _, _, _ -> } })
    assertEquals(0, dir.list()!!.size)
  }

  @Test
  fun refusesAFileThatIsNoUpdateOfThisApp() {
    val s = store { throw TinyAsrException(TinyAsrException.WRONG_APP, "another key") }
    assertEquals("wrong-app", failure { s.download(source) { _, _, _ -> } })
    assertFalse(s.isReady(source))
    assertEquals(0, dir.list()!!.size)
  }

  @Test
  fun keepsOnlyTheVersionThatIsStillWanted() {
    val s = store()
    s.download(source) { _, _, _ -> }
    File(dir, "scribely-00000000.apk").writeText("older")
    File(dir, "scribely-00000000.apk.part").writeText("older")
    s.keepOnly(source)
    assertEquals(listOf(s.file(source).name), dir.list()!!.toList())
    s.keepOnly(null)
    assertEquals(0, dir.list()!!.size)
  }
}
