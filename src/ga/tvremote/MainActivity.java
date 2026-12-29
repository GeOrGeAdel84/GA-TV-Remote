package ga.tvremote;

import android.app.Activity;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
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

        /*
         * targetSdk 35 and above means Android 15+ draws the app edge to edge, so the page would sit
         * under the status and navigation bars. From API 30 we ask for that layout ourselves and pad
         * the web view by the system bar insets, which keeps every screen clear of both bars. On
         * older releases the window still fits the system bars, so nothing is padded there.
         */
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override
                public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                    android.graphics.Insets bars = insets.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                    v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                    return insets;
                }
            });
        }

        setContentView(web);
        web.loadUrl("file:///android_asset/www/index.html");
        /*
         * The keep-alive service is an extra. If the system refuses to start it, the remote still
         * has to open, so nothing in here may take the activity down.
         */
        try {
            startService(new Intent(this, KeepAliveService.class));
        } catch (Throwable ignored) { }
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
