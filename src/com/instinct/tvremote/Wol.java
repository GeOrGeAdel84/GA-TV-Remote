package com.instinct.tvremote;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;

/** Wake-on-LAN: 6 x 0xFF followed by the MAC sixteen times, to every broadcast the phone can reach. */
public class Wol {

    public static void send(String mac, String ip) {
        byte[] macBytes = parse(mac);
        if (macBytes == null) return;
        byte[] packet = new byte[6 + 16 * 6];
        for (int i = 0; i < 6; i++) packet[i] = (byte) 0xFF;
        for (int r = 0; r < 16; r++) {
            System.arraycopy(macBytes, 0, packet, 6 + r * 6, 6);
        }
        String[] dests = {"255.255.255.255", broadcastFor(ip), ip};
        for (int round = 0; round < 3; round++) {
            for (String dest : dests) {
                if (dest == null || dest.isEmpty()) continue;
                try {
                    DatagramSocket s = new DatagramSocket();
                    s.setBroadcast(true);
                    s.send(new DatagramPacket(packet, packet.length, InetAddress.getByName(dest), 9));
                    s.close();
                } catch (Exception ignored) { }
            }
            try { Thread.sleep(120); } catch (InterruptedException ignored) { }
        }
    }

    /** 192.168.1.37 -> 192.168.1.255 */
    static String broadcastFor(String ip) {
        if (ip == null || !ip.matches("\\d+\\.\\d+\\.\\d+\\.\\d+")) return null;
        int i = ip.lastIndexOf('.');
        return ip.substring(0, i) + ".255";
    }

    static byte[] parse(String mac) {
        String m = Ssap.normalizeMac(mac);
        if (m.isEmpty()) return null;
        String[] parts = m.split(":");
        byte[] out = new byte[6];
        for (int i = 0; i < 6; i++) out[i] = (byte) Integer.parseInt(parts[i], 16);
        return out;
    }
}
