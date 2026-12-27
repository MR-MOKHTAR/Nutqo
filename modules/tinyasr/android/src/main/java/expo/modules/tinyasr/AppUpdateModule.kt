package expo.modules.tinyasr

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.pm.Signature
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Downloads a newer version of the app and hands it to Android, which asks the user before it installs. */
class AppUpdateModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val store get() = store(context.applicationContext)

  override fun definition() = ModuleDefinition {
    Name("AppUpdate")

    Events("onProgress")

    Function("getVersion") { context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: "" }

    /** The kinds of processor code this phone runs, best first. */
    Function("getAbis") { Build.SUPPORTED_ABIS.toList() }

    /** What is there of an update; the files of all others are dropped. */
    AsyncFunction("getStatus") Coroutine { source: SourceRecord? ->
      withContext(Dispatchers.IO) {
        val s = source?.source()
        store.keepOnly(s)
        mapOf("ready" to (s != null && store.isReady(s)), "partialBytes" to (s?.let(store::partialBytes) ?: 0L).toDouble())
      }
    }

    AsyncFunction("download") Coroutine { source: SourceRecord ->
      blocking {
        store.download(source.source(), throttled { phase, bytes, total ->
          sendEvent("onProgress", mapOf("phase" to phase, "bytes" to bytes, "total" to total))
        })
      }
    }

    Function("pause") { store.cancel() }

    /** Whether the user lets this app offer something to install; asked for since Android 8. */
    Function("canInstall") { Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context.packageManager.canRequestPackageInstalls() }

    Function("openInstallSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        open(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.fromParts("package", context.packageName, null)))
      }
    }

    /** Opens Android's own question whether to install the update. */
    AsyncFunction("install") { source: SourceRecord ->
      val uri = FileProvider.getUriForFile(context, "${context.packageName}.nutqo.updates", store.file(source.source()))
      open(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
    }

    OnDestroy { shared?.cancel() }
  }

  private fun open(intent: Intent) {
    val activity = appContext.currentActivity
    if (activity != null) activity.startActivity(intent) else context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  private companion object {
    private var shared: UpdateStore? = null

    @Synchronized
    private fun store(context: Context) = shared ?: UpdateStore(File(context.filesDir, "updates")) { inspect(context.packageManager, context.packageName, it) }.also { shared = it }

    /** Android would refuse such a file too, but only after its own question and without a reason. */
    private fun inspect(manager: PackageManager, name: String, file: File) {
      val mine = manager.getPackageInfo(name, SIGNERS)
      val next = manager.getPackageArchiveInfo(file.path, SIGNERS)
      if (next == null || next.packageName != name || PackageInfoCompat.getLongVersionCode(next) <= PackageInfoCompat.getLongVersionCode(mine) || !continues(mine, next)) {
        throw TinyAsrException(TinyAsrException.WRONG_APP, "not an update of this app")
      }
    }

    @Suppress("DEPRECATION")
    private val SIGNERS = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) PackageManager.GET_SIGNING_CERTIFICATES else PackageManager.GET_SIGNATURES

    /** Whether [next] is signed by who signed [mine], or by a key that this one has handed over to. */
    @Suppress("DEPRECATION")
    private fun continues(mine: PackageInfo, next: PackageInfo): Boolean {
      val now: Array<Signature>?
      val then: Array<Signature>?
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        now = mine.signingInfo?.apkContentsSigners
        then = next.signingInfo?.run { if (hasMultipleSigners()) apkContentsSigners else signingCertificateHistory }
      } else {
        now = mine.signatures
        then = next.signatures
      }
      // not readable on every Android, which checks them itself in any case
      return now == null || then == null || then.toSet().containsAll(now.toSet())
    }
  }
}

/** For the one folder that Android's installer may read. A class of its own, so that it cannot clash with another library's. */
class UpdateFileProvider : FileProvider()
