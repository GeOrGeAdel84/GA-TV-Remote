package com.instinct.tvremote;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** The "tap to come back" notification used when auto-launch is not allowed. */
public class Notifier {

    static void ready(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        String ch = "tvremote_ready";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(ch, "الريموت جاهز", NotificationManager.IMPORTANCE_HIGH);
            nm.createNotificationChannel(c);
        }
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent pi = PendingIntent.getActivity(ctx, 1, open,
                Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(ctx, ch) : new Notification.Builder(ctx);
        b.setContentTitle("الريموت جاهز")
         .setContentText("دوس تفتح الريموت — التلفزيون متوصل")
         .setSmallIcon(android.R.drawable.ic_menu_compass)
         .setAutoCancel(true)
         .setContentIntent(pi);
        nm.notify(4212, b.build());
    }
}
