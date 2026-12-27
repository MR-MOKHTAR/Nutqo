package expo.modules.tinyasr

import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.Collections
import kotlin.concurrent.thread

/** An HTTP server that can break off after [cutAfter] bytes of a body, ignore ranges or answer [status]. */
internal class TestServer(var body: ByteArray) : AutoCloseable {
  var cutAfter = Int.MAX_VALUE
  var ranges = true
  var status = 0
  var hang = false
  /** Changes the settings before the n-th request (from 1) is answered. */
  var beforeRequest: TestServer.(Int) -> Unit = {}
  val starts: MutableList<Int> = Collections.synchronizedList(mutableListOf())
  private val open = Collections.synchronizedList(mutableListOf<Socket>())
  private val socket = ServerSocket(0, 50, InetAddress.getLoopbackAddress())
  val url = "http://127.0.0.1:${socket.localPort}/file"

  init {
    thread(isDaemon = true) {
      while (true) {
        val s = try { socket.accept() } catch (e: Exception) { break }
        open += s
        thread(isDaemon = true) { runCatching { s.use(::serve) } }
      }
    }
  }

  private fun serve(s: Socket) {
    val lines = s.getInputStream().bufferedReader().let { r -> generateSequence { r.readLine()?.takeIf(String::isNotEmpty) }.toList() }
    val from = lines.firstNotNullOfOrNull { Regex("(?i)range: bytes=(\\d+)-").matchEntire(it)?.groupValues?.get(1)?.toInt() }
    starts += from ?: 0
    beforeRequest(starts.size)
    val out = s.getOutputStream()
    if (status != 0) {
      out.write("HTTP/1.1 $status No\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray())
      return
    }
    val at = if (ranges) from ?: 0 else 0
    val head = if (ranges && from != null) "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes $at-${body.size - 1}/${body.size}\r\n" else "HTTP/1.1 200 OK\r\n"
    out.write((head + "Content-Length: ${body.size - at}\r\nConnection: close\r\n\r\n").toByteArray())
    out.write(body, at, minOf(cutAfter, body.size - at))
    out.flush()
    if (hang) Thread.sleep(60_000)
  }

  override fun close() {
    socket.close()
    synchronized(open) { open.forEach { runCatching { it.close() } } }
  }
}
