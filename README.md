# ريموت التلفزيون — TV Remote (Android)

A phone remote for TVs over the local Wi-Fi network (no infrared). The app carries a
catalog of TV brands and models; you pick your brand, pick your TV, and the remote for
that brand lives inside that brand's page. Arabic and English, RTL by default.

Built for Pierre (Dec 17 2026). Package: `com.instinct.tvremote`, version 2.3, minSdk 21,
targetSdk 34.


## The home screen

Your saved TVs sit under their own brand heading — LG with LG, Samsung with Samsung, Toshiba with
Toshiba — each row showing the name you gave it, its model and IP, a pencil to edit it, and a dot that
is mint when the TV has a stored pairing key. Below them, "Add a TV" holds the brand cards. A big
button at the top scans the network for a TV without going through the catalog first.

Naming: after the first pairing the app asks what to call the TV, with quick suggestions, and the name
can be changed later from the pencil or from settings.

## Settings (the gear on the remote)

One screen per TV: rename it, read its model, IP, MAC and OS, see whether the pairing key is stored
(and its last four characters), pair again (clears the key and asks the TV for a new code), forget the
TV (two taps, removes the TV and its key), set the air-mouse sensitivity, switch language, reconnect,
turn the TV on from the phone (Wake-on-LAN), or go back to the device list.

## Performance

- The now-playing poller runs only while the app is in front: `onPause` stops it, `onResume` restarts it.
- App icons arrive one by one and patch their own tile instead of redrawing the row.
- Re-renders keep the scroll position; the model search is debounced; long lists use `content-visibility`.

## The remote screen

- **Apps row** on top: the TV's own app row. The icons are the TV's, not ours: the app asks the TV for
  `com.webos.applicationManager/listLaunchPoints`, takes each launch point's `icon` (or `largeIcon`) URL,
  downloads it from the TV itself over HTTP on port 3000/3001 and hands the UI the bytes as a data URI.
  The row appears first with names only and each icon fills in as it lands. Where the TV serves no icon
  the tile is a dashed placeholder with the app's first letter — never a drawn logo.
- **Now playing**: the app in front of the viewer and, when the TV reports it, the media title,
  plus how long it has been running. The app id comes from `com.webos.applicationManager/getForegroundAppInfo`,
  the media from `com.webos.media/getForegroundAppInfo` (`foregroundAppInfo[0].mediaId`), polled every
  five seconds. The timer is measured on the phone from the moment the app or media changed — webOS does
  not expose a playback position, so it is time since it started, not a scrub position.
- **Pointer preview**: in touchpad and air-mouse mode a small amber dot shows where the pointer is
  heading. It mirrors the same deltas that go to the TV (the gyro deltas are forwarded from the native
  sensor thread), so it is a preview, not a second pointer.
- **Three pointer modes**, switchable on the remote:
  - **D-pad** — arrows, OK, volume and channel rails.
  - **Touchpad** — drag a finger to move the pointer, tap to click; works on any phone.
  - **Air mouse** — the phone's gyroscope drives the pointer (`Sensor.TYPE_GYROSCOPE`, rotation
    integrated into relative moves), with slow/medium/fast sensitivity. Falls back to the touchpad
    with a message on phones without a gyroscope.
- Pointer moves, clicks and scrolls go over the webOS pointer socket as
  `type:move\ndx:…\ndy:…\n\n`, `type:click\n\n`, `type:scroll\ndx:0\ndy:…\n\n`.

## Remembered TV

Once a TV is paired it is remembered: the next launch goes straight into that TV's remote and
reconnects with the stored client-key, no scan, no pairing, no prompt. Back from the remote opens the
scan screen, which lists the saved TVs at the top for switching, with the network scan underneath.

## Pairing

The register message asks for `pairingType: "PIN"` first, because that is what current LG firmware
uses: the TV shows a code, the app takes it and completes the pairing with
`ssap://pairing/setPin {"pin": "…"}`, and the TV answers `registered` with the client-key. If the TV
answers with a `PROMPT` pairing type instead (older firmware), the app switches to the on-TV Allow
prompt and waits there. If the firmware rejects PIN pairing with an error, it retries once with
`PROMPT`. The key from either path is stored per TV, so it never asks twice.

## First screen

The app opens on a network scan, not on the catalog. It sends SSDP M-SEARCH, lists every screen
that answers, and then asks each one for what it reports about itself:

- **LG webOS** — the SSDP device description (friendly name, model number, serial, UDN) and, over a
  short unregistered SSAP connection, `ssap://system/getSystemInfo` (model name, serial) and
  `ssap://com.webos.service.update/getCurrentSWInformation` (firmware version, product name).
- **Samsung Tizen** — `http://ip:8001/api/v2/` without a token: name, model, Wi-Fi MAC, power state.
- **MAC** — from the neighbour table (`/proc/net/arp`) where the platform still exposes it, or from
  the TV's own API. If neither answers, the field stays blank; nothing is filled in by guessing.

Tapping a found TV goes straight to the pairing screen for that TV, and back from the remote returns
to the scan. The catalog (every brand and model, 2014–2025) is one button away at the bottom.

## The catalog

Brand page → model history by year → connect → remote. LG and Samsung carry their model history
from 2014 to 2025, newest year first, each year in a collapsible section with the platform of that
year (webOS 3.0 … webOS 25, Tizen 2.4 … Tizen 9.0) and the number of series in it.

- LG: 276 series across 12 years (OLED per generation plus the LCD families: LB/UB, LF/UF, LH/UH,
  LJ/UJ/SJ, UK/SK, UM and the NANO/QNED/UHD families up to 2025).
- Samsung: 206 series across 12 years (H, J, K, M, N, R, T, A, B, C, D, F years).
- Sizes are shown where they are documented; where they are not, the row keeps the year and series.
- A search field at the top of each brand page takes a full model number. It filters the list and
  decodes the year and platform from the number itself (LG: the year letter B…A or the OLED digit;
  Samsung: the year letter in NU/TU/AU… or the trailing letter on QLED/OLED), then offers to connect
  even when that exact model is not in the list.

Sources for the model history: FlatpanelsHD year line-ups (2015–2025), the LG model-number decode
reference (year letters, OLED generation digits), Samsung's model-year tables, and a public list of
LG model numbers by size family.

---

## What works in this build

| Brand | Protocol | State |
| --- | --- | --- |
| **LG** (webOS) | SSAP over WebSocket, `wss://ip:3001` then `ws://ip:3000` | **Full remote.** Discovery, pairing, stored client-key, keys, TV app row with names and icons, live volume and current app, power off, wake-on-LAN |
| **Samsung** (Tizen) | WebSocket `ws://ip:8001` then `wss://ip:8002` | Remote + allow prompt + stored token + key presses + app launch. Thinner: no live volume, no icon URLs from the TV (the row shows initials), app list depends on the TV answering `ed.installedApp.get` |
| Fresh, Toshiba, Hisense, TCL, Sony, Xiaomi, Philips | Google TV / VIDAA / Titan | **Power-on only** (wake-on-LAN with a MAC you type). Their remote protocols are not in this build and the app says so on the screen |

### LG flow, end to end

1. `Scan the network` sends SSDP `M-SEARCH` for `urn:lge-com:service:webos-second-screen:1`
   (plus Samsung and DIAL targets) and reads each TV's device description for its name and model.
2. Pick the TV (or type its IP) → the app opens `wss://ip:3001` (falls back to `ws://ip:3000`).
3. It sends the SSAP `register` message with the standard permission manifest. The TV shows an
   **Allow** prompt naming the remote. Press Allow with the TV remote.
4. The TV answers `{"type":"registered","payload":{"client-key":"…"}}`. The key is stored per device
   and sent on every later connection, so the TV does not ask again.
5. The MAC comes from `ssap://com.webos.service.connectionmanager/getinfo`
   (`wiredInfo.macAddress` / `wifiInfo.macAddress`) and is stored for wake-on-LAN.
6. The app row is `ssap://com.webos.applicationManager/listLaunchPoints` (falls back to `listApps`);
   icons are fetched from the TV's own `http(s)://ip:3000|3001` icon URLs (self-signed certificate,
   accepted for that host only) and handed to the UI as data URIs. Launch is
   `ssap://system.launcher/launch`.
7. Volume and current app come from subscriptions to `ssap://audio/getVolume` and
   `ssap://com.webos.applicationManager/getForegroundAppInfo`.
8. Key presses go over the pointer-input socket
   (`ssap://com.webos.service.networkinput/getPointerInputSocket`) as
   `type:button\nname:UP\n\n`, which is the path LG's own apps use. Volume, channel and media keys
   fall back to SSAP requests (`ssap://audio/volumeUp`, `ssap://tv/channelUp`, `ssap://media.controls/*`)
   if the pointer socket cannot be opened.
9. Power off: `ssap://system/turnOff`. Power on: wake-on-LAN magic packet (6×0xFF + 16×MAC) to
   255.255.255.255:9, the /24 broadcast and the TV IP, three rounds.

Newer firmware rejects the signed manifest, so the client retries once with the unsigned,
merged permission list (same behaviour as the reference implementation, `aiowebostv`).

### Samsung flow

`ws://ip:8001/api/v2/channels/samsung.remote.control?name=<base64 name>`, then
`wss://ip:8002/...&token=…` if the first fails. The TV shows an allow prompt; the token arrives in
`ms.channel.connect` and is stored. Keys are `ms.remote.control` `SendRemoteKey` `KEY_*`; apps are
`ms.channel.emit` `ed.installedApp.get` / `ed.apps.launch`; the Wi-Fi MAC comes from
`http://ip:8001/api/v2/`.

---

## What is NOT verified (no TV was available here)

Everything below is built to the documented protocol and **has not been run against a real TV**:

- the SSAP register handshake and the on-TV Allow prompt;
- the client-key being accepted on the next launch (so the TV stays silent);
- the pointer-input socket and every key press;
- `listLaunchPoints` output shape and the icon URLs on real firmware (the app tolerates a
  missing or unfetchable icon and shows the app's initials instead);
- the volume / current-app subscriptions;
- the wake-on-LAN packet actually waking a TV from standby (this also needs
  *Settings → Network → Mobile TV On / Turn on via Wi-Fi* enabled on the TV);
- the whole Samsung path (the user is testing LG first).

What **was** verified: the app compiles and signs, the APK installs as a valid package
(`aapt2 dump badging`), the UI renders every screen (screenshots in `screens/`), and the
JS↔Java bridge contract matches on both sides.

---

## Build

```bash
./build.sh          # aapt2 → javac → d8 → zipalign → apksigner
```

Needs: Android build-tools 34, an `android.jar` (API 35 used here), a JDK 17 for javac/d8.
The script expects `~/sdk/bt/android-14`, `~/sdk/plat/android-35/android.jar` and
`~/sdk/jdk-17.0.13+11`; edit the three paths at the top for another machine. Output:
`build/tv-remote-1.1.apk` (signed with `keystore.jks`, debug-grade, not a Play key).

## Layout

```
AndroidManifest.xml
build.sh                     one-shot build
res/                         launcher icon + app name (ar default, en)
assets/www/                  the whole UI (WebView, no framework)
  index.html
  app.css                    design: graphite, one copper accent, hairlines
  data.js                    the brand/model catalog
  ui1.js  ui2.js  ui3.js     catalog + brand, connect + scan + pairing, remote
  app.js                     state, native bridge, mock bridge for browser preview
  icons.js                   inline SVG set
  fonts/                     Space Grotesk + IBM Plex Sans Arabic (OFL, self-hosted)
src/com/instinct/tvremote/
  MainActivity.java          WebView host, back handling
  Bridge.java                @JavascriptInterface: scan, pair, key, apps, wake…
  Ws.java                    RFC 6455 WebSocket client (TLS, self-signed LAN certs)
  Ssap.java                  LG webOS client
  Tizen.java                 Samsung client
  Ssdp.java                  discovery
  Wol.java                   wake-on-LAN
  Http.java                  GET for device descriptions and app icons
  Store.java                 saved TVs (SharedPreferences)
```

The UI is plain HTML/CSS/JS in a WebView; all networking is Java behind the bridge. Opening
`assets/www/index.html` in a browser runs the same UI against a mock bridge (that is how the
screenshots were taken).

## Design notes

Graphite ground, one copper accent, hairline rules, no cards-on-cards, no rounded pills.
Type: Space Grotesk for Latin and figures, IBM Plex Sans Arabic for Arabic, both bundled.
Arabic is the default language and the layout is RTL; the switch is in the top bar.

## Known limits

- LG app icons that the TV serves from a path the phone cannot fetch show as initials.
- Samsung app icons are not available over the socket; initials are shown.
- No text input, no pointer/touchpad, no number pad in v1.
- A TV in deep standby may ignore wake-on-LAN; the app shows the MAC so it can be checked.
