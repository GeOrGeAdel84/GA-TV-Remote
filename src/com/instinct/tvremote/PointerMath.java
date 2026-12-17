package com.instinct.tvremote;

/**
 * Gyro -> TV pointer, kept free of Android so it can be tested on its own.
 *
 * Phone held like a remote (portrait, screen towards you):
 *   yaw right   = positive gyro y  -> pointer right (dx > 0)
 *   pitch up    = positive gyro x  -> pointer up    (dy < 0, TV y grows downwards)
 * A dead zone plus a measured bias removes the slow drift a phone gyro has while it sits still.
 */
public class PointerMath {

    public static final float DEADZONE = 0.045f;   // rad/s (~2.6 deg/s): below this the phone is "still"
    private float biasX, biasY;                    // measured drift per device
    private float carryX, carryY;                  // sub-pixel remainder

    public void setBias(float bx, float by) { biasX = bx; biasY = by; }
    public float biasX() { return biasX; }
    public float biasY() { return biasY; }
    public void reset() { carryX = carryY = 0; }

    private static float clean(float rate, float bias) {
        float v = rate - bias;
        return Math.abs(v) < DEADZONE ? 0f : v;
    }

    /** @return {dx, dy} in TV pixels for this sample. */
    public int[] step(float gx, float gy, float dt, float sensitivity) {
        float yaw = clean(gy, biasY);
        float pitch = clean(gx, biasX);
        carryX += yaw * dt * sensitivity;
        carryY += -pitch * dt * sensitivity;
        int dx = (int) carryX;
        int dy = (int) carryY;
        carryX -= dx;
        carryY -= dy;
        return new int[]{ clamp(dx), clamp(dy) };
    }

    /** Accelerometer fallback: rate of change of the gravity direction, in radians. */
    public int[] stepTilt(float dRoll, float dPitch, float sensitivity) {
        float roll = Math.abs(dRoll) < 0.004f ? 0f : dRoll;
        float pitch = Math.abs(dPitch) < 0.004f ? 0f : dPitch;
        carryX += roll * sensitivity * 0.16f;
        carryY += pitch * sensitivity * 0.16f;
        int dx = (int) carryX;
        int dy = (int) carryY;
        carryX -= dx;
        carryY -= dy;
        return new int[]{ clamp(dx), clamp(dy) };
    }

    private static int clamp(int v) {
        if (v > 60) return 60;
        if (v < -60) return -60;
        return v;
    }
}
