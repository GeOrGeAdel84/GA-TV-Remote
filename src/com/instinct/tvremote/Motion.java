package com.instinct.tvremote;

import android.app.Activity;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

/**
 * Phone-as-pointer. Order of preference:
 *   1. gyroscope            - rate of turn, the right signal for a magic-remote pointer
 *   2. rotation vector      - fused orientation; turn rate is taken from the quaternion delta
 *   3. accelerometer        - tilt; the pointer follows how fast the phone leans, no absolute pointing
 * If none of them exist the UI is told plainly instead of showing a dead pointer.
 */
public class Motion implements SensorEventListener {

    public static final int NONE = 0, GYRO = 1, ROTVEC = 2, ACCEL = 3;

    public interface Cb {
        void move(int dx, int dy);
        void mode(int sensor);      // GYRO / ROTVEC / ACCEL as soon as it is known
        void unavailable();
    }

    private final Activity act;
    private final Cb cb;
    private final PointerMath math = new PointerMath();
    private SensorManager sm;
    private Sensor sensor;
    private int mode = NONE;
    private float sensitivity = 950f;
    private boolean running;

    private long lastNs;
    private float[] lastQuat;
    private float[] gravity = new float[3];
    private float lastRoll, lastPitch;
    private boolean haveTilt;

    /* bias calibration: the first samples of a still phone are its drift */
    private static final int CAL_SAMPLES = 30;
    private int calCount;
    private float calX, calY;
    private boolean calibrated;

    public Motion(Activity act, Cb cb) {
        this.act = act;
        this.cb = cb;
    }

    public void setSensitivity(float s) { sensitivity = s; }

    public int mode() { return mode; }

    public boolean start() {
        sm = (SensorManager) act.getSystemService(Context.SENSOR_SERVICE);
        if (sm == null) { cb.unavailable(); return false; }

        Sensor s = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if (s == null) s = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE_UNCALIBRATED);
        if (s != null) mode = GYRO;
        if (s == null) {
            s = sm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (s != null) mode = ROTVEC;
        }
        if (s == null) {
            s = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            if (s != null) mode = ACCEL;
        }
        if (s == null) { mode = NONE; cb.unavailable(); return false; }

        sensor = s;
        reset();
        running = sm.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME);
        if (!running) { cb.unavailable(); return false; }
        cb.mode(mode);
        return true;
    }

    private void reset() {
        lastNs = 0;
        lastQuat = null;
        haveTilt = false;
        calCount = 0;
        calX = calY = 0;
        calibrated = (mode != GYRO);
        math.reset();
    }

    public void stop() {
        running = false;
        if (sm != null) sm.unregisterListener(this);
    }

    public boolean isRunning() { return running; }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (!running) return;
        long now = e.timestamp;
        if (lastNs == 0) { lastNs = now; return; }
        float dt = (now - lastNs) / 1_000_000_000f;
        lastNs = now;
        if (dt <= 0f || dt > 0.2f) return;

        if (mode == GYRO) {
            float gx = e.values[0], gy = e.values[1];
            if (!calibrated) {
                calX += gx; calY += gy; calCount++;
                if (calCount >= CAL_SAMPLES) {
                    math.setBias(calX / calCount, calY / calCount);
                    calibrated = true;
                }
                return;                       // stay still while measuring, so it does not creep
            }
            int[] d = math.step(gx, gy, dt, sensitivity);
            if (d[0] != 0 || d[1] != 0) cb.move(d[0], d[1]);
            return;
        }

        if (mode == ROTVEC) {
            float[] q = new float[4];
            if (e.values.length >= 4) {
                System.arraycopy(e.values, 0, q, 0, 4);
            } else {
                SensorManager.getQuaternionFromVector(q, e.values);
            }
            if (lastQuat != null) {
                // relative rotation between the two orientations -> angle about x and y
                float[] dq = quatMul(quatInv(lastQuat), q);
                float angle = 2f * (float) Math.acos(Math.max(-1f, Math.min(1f, dq[0])));
                float s = (float) Math.sqrt(Math.max(1e-6f, 1f - dq[0] * dq[0]));
                float ax = dq[1] / s, ay = dq[2] / s;
                float gx = ax * angle / dt, gy = ay * angle / dt;
                int[] d = math.step(gx, gy, dt, sensitivity);
                if (d[0] != 0 || d[1] != 0) cb.move(d[0], d[1]);
            }
            lastQuat = q;
            return;
        }

        if (mode == ACCEL) {
            final float alpha = 0.8f;
            for (int i = 0; i < 3; i++) gravity[i] = alpha * gravity[i] + (1 - alpha) * e.values[i];
            float roll = (float) Math.atan2(gravity[0], gravity[2]);
            float pitch = (float) Math.atan2(-gravity[1], Math.sqrt(gravity[0] * gravity[0] + gravity[2] * gravity[2]));
            if (haveTilt) {
                float dRoll = roll - lastRoll, dPitch = pitch - lastPitch;
                int[] d = math.stepTilt(-dRoll, -dPitch, sensitivity);
                if (d[0] != 0 || d[1] != 0) cb.move(d[0], d[1]);
            }
            lastRoll = roll; lastPitch = pitch; haveTilt = true;
        }
    }

    private static float[] quatInv(float[] q) { return new float[]{q[0], -q[1], -q[2], -q[3]}; }

    private static float[] quatMul(float[] a, float[] b) {
        return new float[]{
            a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
            a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
            a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
            a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
        };
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) { }
}
