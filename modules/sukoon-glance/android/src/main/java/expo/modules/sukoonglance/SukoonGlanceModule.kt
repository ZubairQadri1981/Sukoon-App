package expo.modules.sukoonglance

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS bridge for the glance surfaces (see Glance.kt and lib/glance.ts). */
class SukoonGlanceModule : Module() {
  private val context: Context?
    get() = appContext.reactContext?.applicationContext

  override fun definition() = ModuleDefinition {
    Name("SukoonGlance")

    /** Store a new payload (JSON) and apply it: notification, alarm, tile. */
    Function("sync") { json: String ->
      val ctx = context ?: return@Function false
      Glance.store(ctx, json)
      Glance.refresh(ctx)
      true
    }

    /** Forget the payload: the notification goes, the alarm is cancelled. */
    Function("clear") {
      val ctx = context ?: return@Function false
      Glance.clear(ctx)
      true
    }

    /** Whether any Sukoon widget is on the home screen. */
    Function("hasWidgets") {
      val ctx = context ?: return@Function false
      Glance.hasWidgets(ctx)
    }
  }
}
