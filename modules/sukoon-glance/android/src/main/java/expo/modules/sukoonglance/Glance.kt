package expo.modules.sukoonglance

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.service.quicksettings.TileService
import org.json.JSONObject

/**
 * Sukoon's Android "glance" surfaces, driven by one payload the JS side writes
 * (lib/glance.ts): the instants at which a glance changes (each salah time,
 * each midnight in the location's zone, and each midnight on the device for
 * the Daily Ayah), the next prayers as ready-made, localized titles, and
 * whether the next-prayer notification is on.
 *
 * Nothing here calculates a prayer time; it only reads the payload.
 *
 *  - Redraws the home-screen widgets at each of those instants with ONE exact
 *    alarm at a time (about seven a day), re-armed from the payload each time.
 *  - The Prayer widget's countdown ("in 1 h 20 m", in 5-minute steps) gets a
 *    second, NON-WAKING alarm at the next step: while the screen is off it
 *    simply waits, so it costs nothing until the phone is in use anyway. Only
 *    while a Prayer widget is on the home screen, and it redraws only that one.
 *  - The optional next-prayer notification: ongoing, low importance (no sound,
 *    no vibration, no badge), with the system chronometer counting down to the
 *    prayer, so it ticks with no wakeups at all.
 *  - The Quick Settings tile reads the same payload.
 *
 * No alarm is kept when there is no widget on the home screen and the
 * notification is off.
 */
object Glance {
  const val ACTION_TICK = "expo.modules.sukoonglance.TICK"
  const val ACTION_COUNTDOWN = "expo.modules.sukoonglance.COUNTDOWN"
  const val NOTIFICATION_TAG = "sukoon-glance-next"
  private const val NOTIFICATION_ID = 7302
  private const val CHANNEL_ID = "glance-next"
  private const val PREFS = "sukoon_glance"
  private const val KEY_PAYLOAD = "payload"
  private const val REQUEST_TICK = 7301
  private const val REQUEST_OPEN = 7303
  private const val REQUEST_COUNTDOWN = 7304
  /** The countdown's step: the widget says "in 1 h 20 m", rounded up to this. */
  const val STEP_MS = 5 * 60 * 1000L
  /** How late a countdown redraw may come (it never wakes the phone anyway). */
  private const val COUNTDOWN_WINDOW_MS = 60 * 1000L
  /** Provider class suffix of the Prayer widget (react-native-android-widget: <package>.widget.<Name>). */
  private const val PRAYER_PROVIDER_SUFFIX = ".widget.Prayer"
  /** Fire just after a boundary, so "next" has already moved on when it is read. */
  private const val AFTER_BOUNDARY_MS = 1500L
  private const val DEFAULT_URI = "sukoon:///tools/prayer"

  data class Entry(val at: Long, val title: String)

  data class Payload(
    val ticks: List<Long>,
    val entries: List<Entry>,
    val ongoing: Boolean,
    val text: String,
    val channelName: String,
    val tileLabel: String,
    val uri: String,
  )

  fun store(ctx: Context, json: String) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_PAYLOAD, json).commit()
  }

  fun clear(ctx: Context) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY_PAYLOAD).commit()
    refresh(ctx)
  }

  fun load(ctx: Context): Payload? {
    val raw = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_PAYLOAD, null) ?: return null
    return try {
      val o = JSONObject(raw)
      val ticks = mutableListOf<Long>()
      o.optJSONArray("ticks")?.let { a -> for (i in 0 until a.length()) ticks.add(a.optLong(i)) }
      val entries = mutableListOf<Entry>()
      o.optJSONArray("entries")?.let { a ->
        for (i in 0 until a.length()) {
          val e = a.optJSONObject(i) ?: continue
          val at = e.optLong("at", 0L)
          val title = e.optString("title", "")
          if (at > 0L && title.isNotEmpty()) entries.add(Entry(at, title))
        }
      }
      Payload(
        ticks = ticks.filter { it > 0L }.sorted(),
        entries = entries.sortedBy { it.at },
        ongoing = o.optBoolean("ongoing", false),
        text = o.optString("text", ""),
        channelName = o.optString("channelName", "Next prayer"),
        tileLabel = o.optString("tileLabel", "Next prayer"),
        uri = o.optString("uri", DEFAULT_URI).ifEmpty { DEFAULT_URI },
      )
    } catch (e: Exception) {
      null
    }
  }

  fun nextEntry(p: Payload?, now: Long = System.currentTimeMillis()): Entry? =
    p?.entries?.firstOrNull { it.at > now }

  /** A boundary passed (or the clock changed): redraw the widgets, then everything else. */
  fun tick(ctx: Context) {
    redrawWidgets(ctx)
    refresh(ctx)
  }

  /** The countdown stepped down: redraw the Prayer widget only, and arm the next step. */
  fun countdownTick(ctx: Context) {
    redrawWidgets(ctx, prayerWidgets(ctx))
    armCountdown(ctx, load(ctx), System.currentTimeMillis())
  }

  /** Re-post or remove the notification, re-arm the next wakeup, refresh the tile. */
  fun refresh(ctx: Context) {
    val p = load(ctx)
    val now = System.currentTimeMillis()
    val next = nextEntry(p, now)
    if (p != null && p.ongoing && next != null) postOngoing(ctx, p, next) else cancelOngoing(ctx)
    arm(ctx, p, now)
    armCountdown(ctx, p, now)
    try {
      TileService.requestListeningState(ctx, ComponentName(ctx, NextPrayerTileService::class.java))
    } catch (e: Exception) {
      // No Quick Settings on this device or the tile was never added: nothing to refresh.
    }
  }

  // ── widgets ──────────────────────────────────────────────────────────────

  private fun ourWidgets(ctx: Context): List<Pair<ComponentName, IntArray>> {
    val mgr = AppWidgetManager.getInstance(ctx) ?: return emptyList()
    return try {
      mgr.installedProviders
        .filter { it.provider.packageName == ctx.packageName }
        .map { it.provider to mgr.getAppWidgetIds(it.provider) }
        .filter { it.second.isNotEmpty() }
    } catch (e: Exception) {
      emptyList()
    }
  }

  fun hasWidgets(ctx: Context): Boolean = ourWidgets(ctx).isNotEmpty()

  private fun prayerWidgets(ctx: Context): List<Pair<ComponentName, IntArray>> =
    ourWidgets(ctx).filter { it.first.className.endsWith(PRAYER_PROVIDER_SUFFIX) }

  /** The widget providers redraw through react-native-android-widget's own update path. */
  fun redrawWidgets(ctx: Context, widgets: List<Pair<ComponentName, IntArray>> = ourWidgets(ctx)) {
    for ((component, ids) in widgets) {
      val intent = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .setComponent(component)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      ctx.sendBroadcast(intent)
    }
  }

  // ── the one alarm ────────────────────────────────────────────────────────

  private fun tickIntent(ctx: Context): PendingIntent {
    val intent = Intent(ctx, GlanceReceiver::class.java).setAction(ACTION_TICK)
    return PendingIntent.getBroadcast(
      ctx, REQUEST_TICK, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun arm(ctx: Context, p: Payload?, now: Long) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val pi = tickIntent(ctx)
    val at = p?.ticks?.firstOrNull { it > now }
    if (p == null || at == null || !(p.ongoing || hasWidgets(ctx))) {
      am.cancel(pi)
      return
    }
    val fireAt = at + AFTER_BOUNDARY_MS
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pi)
      } else {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pi)
      }
    } catch (e: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pi)
    }
  }

  // ── the countdown's non-waking alarm ─────────────────────────────────────

  /**
   * The next instant the countdown text changes: the prayer minus a whole
   * number of steps, after now. Null in the last step (the boundary alarm
   * redraws at the prayer itself).
   */
  fun countdownStep(target: Long, now: Long): Long? {
    val steps = (target - now) / STEP_MS
    if (steps < 1) return null
    var at = target - steps * STEP_MS
    if (at <= now + 1000L) at += STEP_MS
    return if (at < target) at else null
  }

  private fun countdownIntent(ctx: Context): PendingIntent {
    val intent = Intent(ctx, GlanceReceiver::class.java).setAction(ACTION_COUNTDOWN)
    return PendingIntent.getBroadcast(
      ctx, REQUEST_COUNTDOWN, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun armCountdown(ctx: Context, p: Payload?, now: Long) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val pi = countdownIntent(ctx)
    val next = nextEntry(p, now)
    val at = if (next != null) countdownStep(next.at, now) else null
    if (at == null || prayerWidgets(ctx).isEmpty()) {
      am.cancel(pi)
      return
    }
    // RTC, not RTC_WAKEUP: with the screen off this waits for the phone to wake.
    // A window, not an exact alarm: no exact-alarm permission, batched with others.
    am.setWindow(AlarmManager.RTC, at, COUNTDOWN_WINDOW_MS, pi)
  }

  // ── the next-prayer notification ─────────────────────────────────────────

  fun openIntent(ctx: Context, uri: String): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse(uri))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  fun openPendingIntent(ctx: Context, uri: String): PendingIntent =
    PendingIntent.getActivity(
      ctx, REQUEST_OPEN, openIntent(ctx, uri), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

  private fun smallIcon(ctx: Context): Int {
    val id = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
    return if (id != 0) id else ctx.applicationInfo.icon
  }

  private fun postOngoing(ctx: Context, p: Payload, next: Entry) {
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) return

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(CHANNEL_ID, p.channelName, NotificationManager.IMPORTANCE_LOW).apply {
        setShowBadge(false)
        enableVibration(false)
        setSound(null, null)
      }
      nm.createNotificationChannel(channel)
      Notification.Builder(ctx, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(ctx).setPriority(Notification.PRIORITY_LOW)
    }

    builder
      .setSmallIcon(smallIcon(ctx))
      .setColor(0xFF2D6A4F.toInt())
      .setContentTitle(next.title)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(true)
      .setWhen(next.at)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setContentIntent(openPendingIntent(ctx, p.uri))
    if (p.text.isNotEmpty()) builder.setContentText(p.text)

    try {
      nm.notify(NOTIFICATION_TAG, NOTIFICATION_ID, builder.build())
    } catch (e: SecurityException) {
      // Notifications were turned off between the check and the post.
    }
  }

  private fun cancelOngoing(ctx: Context) {
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    nm.cancel(NOTIFICATION_TAG, NOTIFICATION_ID)
  }
}
