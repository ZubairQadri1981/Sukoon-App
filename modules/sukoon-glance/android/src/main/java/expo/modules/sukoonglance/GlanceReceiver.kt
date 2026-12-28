package expo.modules.sukoonglance

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Wakes the glance surfaces: at a prayer boundary or midnight (our one exact
 * alarm), after a reboot or an app update (alarms do not survive either),
 * when the clock or the zone changes, and when the phone's language changes
 * (the app follows it, so the widgets' words do too). Every case is the same:
 * redraw, re-post, re-arm. The countdown's non-waking step only redraws the
 * Prayer widget.
 */
class GlanceReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Glance.ACTION_TICK,
      Intent.ACTION_BOOT_COMPLETED,
      Intent.ACTION_MY_PACKAGE_REPLACED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_LOCALE_CHANGED -> Glance.tick(context.applicationContext)
      Glance.ACTION_COUNTDOWN -> Glance.countdownTick(context.applicationContext)
    }
  }
}
