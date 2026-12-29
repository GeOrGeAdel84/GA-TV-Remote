package ga.tvremote;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

/**
 * Keeps the app's process - and with it the TV sockets - alive while the phone is locked, so the
 * remote comes back already connected. A foreground service is the only honest way to do that on
 * modern Android; it shows a quiet ongoing notification the whole time it runs.
 */
public class KeepAliveService extends Service {

    static final String CHANNEL = "tvremote_alive";
    static final int ID = 4211;
    static boolean running = false;

    @Override
    public void onCreate() {
        super.onCreate();
        running = true;
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, getString(R.string.app_name), NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open,
                Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        b.setContentTitle("الريموت شغال")
         .setContentText("التلفزيون متوصل — الريموت هيفتح لوحده لما تشغّل الشاشة")
         .setSmallIcon(android.R.drawable.ic_menu_compass)
         .setOngoing(true)
         .setContentIntent(pi);
        /*
         * The foreground service must never be able to end the app. If the system refuses the type
         * or the notification, the service just stops being a foreground service; the remote keeps
         * working while the app is on screen, which is the part that matters.
         */
        try {
            startForeground(ID, b.build());
        } catch (Throwable t) {
            stopSelf();
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
