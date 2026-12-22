package expo.modules.transferservice

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationManagerCompat

class InviteNotification(private val context: Context) {
  @SuppressLint("MissingPermission")
  fun show(title: String, body: String, url: String, channelName: String) {
    val manager = NotificationManagerCompat.from(context)
    if (!manager.areNotificationsEnabled()) return
    ensureChannel(channelName)
    val notification = Notification.Builder(context, CHANNEL_ID)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(Notification.BigTextStyle().bigText(body))
      .setSmallIcon(R.drawable.ic_transfer_notification)
      .setCategory(Notification.CATEGORY_MESSAGE)
      .setAutoCancel(true)
      .setContentIntent(openIntent(url))
      .build()
    manager.notify(NOTIFICATION_TAG, url.hashCode(), notification)
  }

  private fun ensureChannel(channelName: String) {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    val channel = NotificationChannel(
      CHANNEL_ID,
      channelName.ifEmpty { CHANNEL_ID },
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      lockscreenVisibility = Notification.VISIBILITY_PRIVATE
    }
    manager.createNotificationChannel(channel)
  }

  private fun openIntent(url: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      url.hashCode(),
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
  }

  private companion object {
    const val CHANNEL_ID = "altersend_invites"
    const val NOTIFICATION_TAG = "invite"
  }
}
