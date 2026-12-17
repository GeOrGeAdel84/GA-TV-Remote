package com.instinct.tvremote;

import android.app.Activity;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

/**
 * Phone-as-pointer: the gyroscope's rotation is turned into pointer movement on the TV.
 * The webOS pointer socket takes relative moves, so a delta is all we send.
 */
public class Motion implements SensorEventListener {

    public interface Cb {
        void move(int dx, int dy);
        void unavailable();
    }

    private final Activity act;
    private final Cb cb;
    private SensorManager sm;
    private Sensor gyro;
    private float sensitivity = 900f;
    private long lastNs;
    private float accX, accY;
    private boolean running;

    public Motion(Activity act, Cb cb) {
        this.act = act;
        this.cb = cb;
    }

    public void setSensitivity(float s) { sensitivity = s; }

    public boolean start() {
        sm = (SensorManager) act.getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) { cb.unavailable(); return false; }
        gyro = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (gyro == null) { cb.unavailable(); return false; }
        lastNs = 0;
        accX = accY = 0;
        running = sm.registerListener(this, gyro, SensorManager.SENSOR_DELAY_GAME);
        if (!running) cb.unavailable();
        return running;
    }

    public void stop() {
        running = false;
        if (sm != null) sm.unregisterListener(this);
    }

    public boolean isRunning() { return running; }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (!running || e.values.length < 3) return;
        long now = e.timestamp;
        if (lastNs == 0) { lastNs = now; return; }
        float dt = (now - lastNs) / 1_000_000_000f;
        lastNs = now;
        if (dt <= 0 || dt > 0.2f) return;

        // Y is yaw (left/right), X is pitch (up/down) when the phone is held like a remote.
        accX += -e.values[1] * dt * sensitivity;
        accY += -e.values[0] * dt * sensitivity;

        int dx = (int) accX;
        int dy = (int) accY;
        if (dx != 0 || dy != 0) {
            accX -= dx;
            accY -= dy;
            cb.move(clamp(dx), clamp(dy));
        }
    }

    private int clamp(int v) {
        if (v > 60) return 60;
        if (v < -60) return -60;
        return v;
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) { }
}
