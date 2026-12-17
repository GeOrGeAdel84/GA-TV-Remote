package com.instinct.tvremote;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {

    private WebView web;
    private Bridge bridge;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setBackgroundColor(0xFF0C0E0F);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        bridge = new Bridge(this, web);
        web.addJavascriptInterface(bridge, "__android");

        setContentView(web);
        web.loadUrl("file:///android_asset/www/index.html");
        startService(new Intent(this, KeepAliveService.class));
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (bridge != null) bridge.setActive(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (bridge != null) bridge.setActive(true);
        if (web != null) web.evaluateJavascript("window.__resumed && window.__resumed()", null);
    }

    @Override
    public void onBackPressed() {
        if (web != null) {
            web.evaluateJavascript("window.__backPressed && window.__backPressed()", null);
        } else {
            super.onBackPressed();
        }
    }
}
