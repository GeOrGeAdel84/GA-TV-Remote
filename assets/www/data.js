/* TV catalog — brands and their 2025/2024 series.
   proto: webos | tizen | google-tv | vidaa | titan | none
   support: full (remote implemented) | power (wake-on-LAN only) */
window.CATALOG = [
  {
    years: window.LG_YEARS,
    id: 'lg', mono: 'LG', name: { en: 'LG', ar: 'إل جي' },
    proto: 'webos', support: 'full', os: 'webOS',
    line: { en: 'Full remote over Wi-Fi · webOS 3.0 and newer', ar: 'ريموت كامل عبر الواي فاي · webOS 3.0 وأحدث' },
    series: [
      { name: { en: 'OLED evo · 2025', ar: 'OLED evo · 2025' }, models: [
        { id: 'lg-m5', name: 'OLED M5', sizes: '65–97', year: 2025 },
        { id: 'lg-g5', name: 'OLED G5', sizes: '48–97', year: 2025 },
        { id: 'lg-c5', name: 'OLED C5', sizes: '42–83', year: 2025 },
        { id: 'lg-b5', name: 'OLED B5', sizes: '48–83', year: 2025 }
      ]},
      { name: { en: 'OLED · 2024', ar: 'OLED · 2024' }, models: [
        { id: 'lg-g4', name: 'OLED G4', sizes: '55–97', year: 2024 },
        { id: 'lg-c4', name: 'OLED C4', sizes: '42–83', year: 2024 },
        { id: 'lg-b4', name: 'OLED B4', sizes: '48–83', year: 2024 }
      ]},
      { name: { en: 'QNED evo', ar: 'QNED evo' }, models: [
        { id: 'lg-qned9m', name: 'QNED9M', sizes: '65–86', year: 2025 },
        { id: 'lg-qned85', name: 'QNED85', sizes: '55–86', year: 2025 },
        { id: 'lg-qned80', name: 'QNED80', sizes: '43–75', year: 2025 },
        { id: 'lg-qned75', name: 'QNED75', sizes: '43–75', year: 2024 }
      ]},
      { name: { en: 'UHD', ar: 'UHD' }, models: [
        { id: 'lg-ut80', name: 'UT80', sizes: '43–75', year: 2024 },
        { id: 'lg-ut73', name: 'UT73', sizes: '43–65', year: 2024 },
        { id: 'lg-uq75', name: 'UQ75', sizes: '43–75', year: 2023 }
      ]}
    ]
  },
  {
    years: window.SS_YEARS,
    id: 'samsung', mono: 'SS', name: { en: 'Samsung', ar: 'سامسونج' },
    proto: 'tizen', support: 'full', os: 'Tizen',
    line: { en: 'Remote over Wi-Fi · 2016 and newer (allow prompt on the TV)', ar: 'ريموت عبر الواي فاي · 2016 وأحدث (موافقة على الشاشة)' },
    series: [
      { name: { en: 'Neo QLED 8K', ar: 'Neo QLED 8K' }, models: [
        { id: 'ss-qn990f', name: 'QN990F', sizes: '65–98', year: 2025 },
        { id: 'ss-qn900f', name: 'QN900F', sizes: '65–85', year: 2025 }
      ]},
      { name: { en: 'Neo QLED 4K', ar: 'Neo QLED 4K' }, models: [
        { id: 'ss-qn90f', name: 'QN90F', sizes: '43–98', year: 2025 },
        { id: 'ss-qn85f', name: 'QN85F', sizes: '55–85', year: 2025 },
        { id: 'ss-qn80f', name: 'QN80F', sizes: '50–85', year: 2025 },
        { id: 'ss-qn70f', name: 'QN70F', sizes: '43–75', year: 2025 }
      ]},
      { name: { en: 'OLED', ar: 'OLED' }, models: [
        { id: 'ss-s95f', name: 'S95F', sizes: '55–83', year: 2025 },
        { id: 'ss-s90f', name: 'S90F', sizes: '42–83', year: 2025 },
        { id: 'ss-s85f', name: 'S85F', sizes: '55–77', year: 2025 }
      ]},
      { name: { en: 'Crystal UHD · The Frame', ar: 'Crystal UHD · The Frame' }, models: [
        { id: 'ss-u8000f', name: 'U8000F', sizes: '43–85', year: 2025 },
        { id: 'ss-du7000', name: 'DU7000', sizes: '43–75', year: 2024 },
        { id: 'ss-ls03f', name: 'The Frame LS03F', sizes: '43–85', year: 2025 }
      ]}
    ]
  },
  {
    id: 'fresh', mono: 'F', name: { en: 'Fresh', ar: 'فريش' },
    proto: 'google-tv', support: 'power', os: 'Google TV / Linux',
    line: { en: 'Power-on over Wi-Fi now · full remote not wired yet', ar: 'تشغيل عبر الواي فاي دلوقتي · الريموت الكامل لسه' },
    series: [
      { name: { en: 'Google TV', ar: 'Google TV' }, models: [
        { id: 'fr-43mf435g', name: '43MF435G', sizes: '43', year: 2025 },
        { id: 'fr-40mf435g', name: '40MF435G', sizes: '40', year: 2025 },
        { id: 'fr-55mu445g', name: '55MU445G', sizes: '55', year: 2025 },
        { id: 'fr-43mf423c', name: '43MF423C', sizes: '43', year: 2024 }
      ]},
      { name: { en: 'Linux / LED', ar: 'Linux / LED' }, models: [
        { id: 'fr-32lh423ce', name: '32LH423CE', sizes: '32', year: 2024 },
        { id: 'fr-32lh2230', name: '32LH2230', sizes: '32', year: 2024 },
        { id: 'fr-32lh123e', name: '32LH123E', sizes: '32', year: 2023 }
      ]}
    ]
  },
  {
    id: 'toshiba', mono: 'TS', name: { en: 'Toshiba', ar: 'توشيبا' },
    proto: 'vidaa', support: 'power', os: 'VIDAA',
    line: { en: 'Power-on over Wi-Fi now · VIDAA remote not wired yet', ar: 'تشغيل عبر الواي فاي دلوقتي · ريموت VIDAA لسه' },
    series: [
      { name: { en: 'QLED · 2025', ar: 'QLED · 2025' }, models: [
        { id: 'ts-m450rp', name: 'M450RP', sizes: '55–65', year: 2025 }
      ]},
      { name: { en: '4K UHD · 2025', ar: '4K UHD · 2025' }, models: [
        { id: 'ts-c350rp', name: 'C350RP', sizes: '43–65', year: 2025 },
        { id: 'ts-v35rp', name: 'V35RP', sizes: '43–65', year: 2025 }
      ]},
      { name: { en: 'HD LED', ar: 'HD LED' }, models: [
        { id: 'ts-32l3965', name: '32L3965EA', sizes: '32', year: 2024 }
      ]}
    ]
  },
  {
    id: 'hisense', mono: 'HS', name: { en: 'Hisense', ar: 'هايسنس' },
    proto: 'vidaa', support: 'power', os: 'VIDAA',
    line: { en: 'Power-on over Wi-Fi now · VIDAA remote not wired yet', ar: 'تشغيل عبر الواي فاي دلوقتي · ريموت VIDAA لسه' },
    series: [
      { name: { en: '4K · 2025', ar: '4K · 2025' }, models: [
        { id: 'hs-a6k', name: 'A6K', sizes: '43–75', year: 2025 },
        { id: 'hs-e7kq', name: 'E7KQ', sizes: '55–65', year: 2024 }
      ]}
    ]
  },
  {
    id: 'tcl', mono: 'TCL', name: { en: 'TCL', ar: 'TCL' },
    proto: 'google-tv', support: 'power', os: 'Google TV',
    line: { en: 'Power-on over Wi-Fi now · full remote not wired yet', ar: 'تشغيل عبر الواي فاي دلوقتي · الريموت الكامل لسه' },
    series: [
      { name: { en: 'Mini LED · 2025', ar: 'Mini LED · 2025' }, models: [
        { id: 'tcl-x11k', name: 'X11K', sizes: '85–115', year: 2025 },
        { id: 'tcl-c9k', name: 'C9K', sizes: '65–98', year: 2025 },
        { id: 'tcl-c8k', name: 'C8K', sizes: '55–98', year: 2025 },
        { id: 'tcl-c7k', name: 'C7K', sizes: '50–98', year: 2025 },
        { id: 'tcl-c6k', name: 'C6K', sizes: '50–85', year: 2025 }
      ]}
    ]
  },
  {
    id: 'sony', mono: 'SNY', name: { en: 'Sony', ar: 'سوني' },
    proto: 'google-tv', support: 'power', os: 'Google TV',
    line: { en: 'Power-on over Wi-Fi now · full remote not wired yet', ar: 'تشغيل عبر الواي فاي دلوقتي · الريموت الكامل لسه' },
    series: [
      { name: { en: 'BRAVIA · 2025', ar: 'BRAVIA · 2025' }, models: [
        { id: 'sony-b8ii', name: 'BRAVIA 8 II', sizes: '55–77', year: 2025 },
        { id: 'sony-b5', name: 'BRAVIA 5', sizes: '55–98', year: 2025 },
        { id: 'sony-b3', name: 'BRAVIA 3', sizes: '43–75', year: 2025 },
        { id: 'sony-b2ii', name: 'BRAVIA 2 II', sizes: '43–75', year: 2025 }
      ]}
    ]
  },
  {
    id: 'xiaomi', mono: 'MI', name: { en: 'Xiaomi', ar: 'شاومي' },
    proto: 'google-tv', support: 'power', os: 'Google TV',
    line: { en: 'Power-on over Wi-Fi now · full remote not wired yet', ar: 'تشغيل عبر الواي فاي دلوقتي · الريموت الكامل لسه' },
    series: [
      { name: { en: 'Google TV', ar: 'Google TV' }, models: [
        { id: 'mi-a-pro', name: 'TV A Pro', sizes: '43–65', year: 2024 },
        { id: 'mi-q2', name: 'TV Q2', sizes: '55–65', year: 2024 }
      ]}
    ]
  },
  {
    id: 'philips', mono: 'PH', name: { en: 'Philips', ar: 'فيليبس' },
    proto: 'titan', support: 'power', os: 'Google TV / Titan',
    line: { en: 'Power-on over Wi-Fi now · full remote not wired yet', ar: 'تشغيل عبر الواي فاي دلوقتي · الريموت الكامل لسه' },
    series: [
      { name: { en: 'Google TV · 2025', ar: 'Google TV · 2025' }, models: [
        { id: 'ph-pus8519', name: 'PUS8519', sizes: '43–75', year: 2025 },
        { id: 'ph-pus8079', name: 'PUS8079', sizes: '43–70', year: 2025 }
      ]}
    ]
  }
];

/* Key maps per platform. `key` is the app's neutral name; the adapter maps it. */
window.KEYMAP = {
  webos: {
    up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT', ok: 'ENTER',
    back: 'BACK', home: 'HOME', menu: 'MENU', exit: 'EXIT', info: 'INFO',
    volup: 'VOLUMEUP', voldown: 'VOLUMEDOWN', mute: 'MUTE',
    chup: 'CHANNELUP', chdown: 'CHANNELDOWN', play: 'PLAY', pause: 'PAUSE',
    stop: 'STOP', rewind: 'REWIND', ff: 'FASTFORWARD',
    red: 'RED', green: 'GREEN', yellow: 'YELLOW', blue: 'BLUE',
    '0': '0', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9'
  },
  tizen: {
    up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT', ok: 'KEY_ENTER',
    back: 'KEY_RETURN', home: 'KEY_HOME', menu: 'KEY_MENU', exit: 'KEY_EXIT', info: 'KEY_INFO',
    volup: 'KEY_VOLUP', voldown: 'KEY_VOLDOWN', mute: 'KEY_MUTE',
    chup: 'KEY_CHUP', chdown: 'KEY_CHDOWN', play: 'KEY_PLAY', pause: 'KEY_PAUSE',
    stop: 'KEY_STOP', rewind: 'KEY_REWIND', ff: 'KEY_FF',
    red: 'KEY_RED', green: 'KEY_GREEN', yellow: 'KEY_YELLOW', blue: 'KEY_CYAN',
    '0': 'KEY_0', '1': 'KEY_1', '2': 'KEY_2', '3': 'KEY_3', '4': 'KEY_4',
    '5': 'KEY_5', '6': 'KEY_6', '7': 'KEY_7', '8': 'KEY_8', '9': 'KEY_9'
  }
};
