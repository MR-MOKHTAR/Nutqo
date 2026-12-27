package expo.modules.tinyasr

import android.view.View
import android.view.ViewGroup
import com.facebook.react.modules.i18nmanager.I18nUtil
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Turns the whole app from right to left or back. React Native saves the direction but reads it again
 * only when its root is measured, which a reload of the app alone does not bring about.
 */
class LayoutDirectionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LayoutDirection")

    AsyncFunction("set") { rtl: Boolean ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      I18nUtil.instance.allowRTL(context, rtl)
      I18nUtil.instance.forceRTL(context, rtl)
      appContext.currentActivity?.window?.decorView?.let(::measureAgain)
      Unit
    }.runOnQueue(Queues.MAIN)
  }

  private fun measureAgain(view: View) {
    view.requestLayout()
    if (view is ViewGroup) for (i in 0 until view.childCount) measureAgain(view.getChildAt(i))
  }
}
