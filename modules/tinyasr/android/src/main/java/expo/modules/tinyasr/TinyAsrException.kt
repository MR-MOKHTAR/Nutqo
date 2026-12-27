package expo.modules.tinyasr

/** An error the app shows in its own words, by [code]. */
internal class TinyAsrException(val code: String, message: String, cause: Throwable? = null) : Exception(message, cause) {
  companion object {
    const val NETWORK = "network"
    const val NO_SPACE = "no-space"
    const val CORRUPT = "corrupt"
    const val CANCELLED = "cancelled"
    const val BUSY = "busy"
    const val NOT_INSTALLED = "not-installed"
    const val MICROPHONE = "microphone"
    const val NO_AUDIO = "no-audio"
    const val UNREADABLE = "unreadable"
    const val WRONG_APP = "wrong-app"
    const val ENGINE = "engine"
  }
}
