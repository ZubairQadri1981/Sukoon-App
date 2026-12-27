package expo.modules.sukoonglance

import android.annotation.SuppressLint
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * Quick Settings tile: shows the next prayer ("Asr · 3:45 PM"), and tapping it
 * opens Prayer Times. It reads the same payload as the notification, so it
 * needs no calculation and no wakeups of its own.
 */
class NextPrayerTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    val tile = qsTile ?: return
    val p = Glance.load(this)
    val next = Glance.nextEntry(p)
    val label = p?.tileLabel ?: getString(R.string.sukoon_glance_tile_label)
    if (next != null) {
      tile.label = next.title
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) tile.subtitle = label
      tile.state = Tile.STATE_ACTIVE
    } else {
      tile.label = label
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) tile.subtitle = null
      tile.state = Tile.STATE_INACTIVE
    }
    tile.updateTile()
  }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  override fun onClick() {
    super.onClick()
    val uri = Glance.load(this)?.uri ?: "sukoon:///tools/prayer"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(Glance.openPendingIntent(this, uri))
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(Glance.openIntent(this, uri))
    }
  }
}
