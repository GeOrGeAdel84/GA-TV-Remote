package com.instinct.tvremote;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;

/**
 * Screen on / unlocked: bring the remote back up on the same TV. Android only lets an app start an
 * activity from the background when it may draw over other apps, so without that permission this
 * posts a ready notification instead of pretending it worked.
 */
public class ScreenReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent == null ? "" : intent.getAction();
        if (!Intent.ACTION_SCREEN_ON.equals(a) && !Intent.ACTION_USER_PRESENT.equals(a)) return;

        boolean overlay = Settings.canDrawOverlays(ctx);
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (overlay) {
            try { ctx.startActivity(open); return; } catch (Exception ignored) { }
        }
        Notifier.ready(ctx);
    }
}
