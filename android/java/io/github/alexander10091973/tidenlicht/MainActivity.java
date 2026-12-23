package io.github.alexander10091973.tidenlicht;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.Map;

/**
 * Zeigt das mitgelieferte Spiel in einer WebView. Die Dateien kommen aus der App, laufen aber unter
 * der Adresse der Webseite. So stimmen die Einladungslinks, und das Spiel geht auch ohne Internet.
 */
public class MainActivity extends Activity {
    private static final String HOST = "alexander10091973.github.io";
    private static final String PATH = "/tidenlicht/";
    private static final String HOME = "https://" + HOST + PATH;
    private static final Map<String, String> FRESH = Collections.singletonMap("Cache-Control", "no-store");

    private FrameLayout root;
    private WebView web;
    private long lastCrash;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF03171A);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            // Die Tastatur soll Namens- und Codefeld nicht verdecken.
            root.setOnApplyWindowInsetsListener((v, in) -> {
                v.setPadding(0, 0, 0, in.getInsets(WindowInsets.Type.ime()).bottom);
                return in;
            });
        }
        open(address(getIntent()));
        fullscreen();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void open(String url) {
        web = new WebView(this);
        web.setBackgroundColor(0xFF03171A);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "TideApp");
        web.setWebViewClient(new Client());
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl(url);
    }

    /** Macht aus einer Einladung die Startadresse. Übernommen werden nur Raumcode und Zuschauen. */
    private static String address(Intent intent) {
        Uri u = intent == null ? null : intent.getData();
        if (u == null || !u.isHierarchical()) return HOME;
        String code = "tidenlicht".equals(u.getScheme()) ? u.getLastPathSegment() : u.getQueryParameter("raum");
        if (code == null || !code.matches("[A-Za-z0-9]{3,8}")) return HOME;
        return HOME + "?raum=" + code + ("1".equals(u.getQueryParameter("zuschauen")) ? "&zuschauen=1" : "");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String url = address(intent);
        if (!url.equals(HOME)) web.loadUrl(url);
    }

    private void fullscreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fullscreen();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        root.removeAllViews();
        web.destroy();
        super.onDestroy();
    }

    /** Zurück schließt erst das offene Fenster im Spiel. Nur auf der Startseite verlässt es die App. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.tideBack && tideBack())", used -> {
            if (!"true".equals(used)) moveTaskToBack(true);
        });
    }

    private void external(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException ignored) {
            // Kein passendes Programm auf dem Gerät.
        }
    }

    private class Bridge {
        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> external(Intent.createChooser(send, null)));
        }
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String p = u.getPath();
            if (!HOST.equals(u.getHost()) || p == null) return null;
            if (p.startsWith(PATH)) {
                String f = p.substring(PATH.length());
                if (f.isEmpty()) f = "index.html";
                try {
                    return new WebResourceResponse(type(f), text(f) ? "utf-8" : null, 200, "OK", FRESH,
                            getAssets().open("www/" + f));
                } catch (IOException e) {
                    // weiter unten als "nicht gefunden" beantwortet
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", FRESH,
                    new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(PATH)) return false;
            if ("https".equals(u.getScheme())) external(new Intent(Intent.ACTION_VIEW, u));
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            root.removeAllViews();
            v.destroy();
            // Einmal neu starten ist harmlos, bei wiederholten Abstürzen lieber beenden als endlos neu laden.
            long now = SystemClock.elapsedRealtime();
            boolean again = lastCrash != 0 && now - lastCrash < 60_000;
            lastCrash = now;
            open(HOME);
            if (again) finish();
            return true;
        }
    }

    private static boolean text(String f) {
        return f.endsWith(".html") || f.endsWith(".js") || f.endsWith(".css") || f.endsWith(".txt");
    }

    private static String type(String f) {
        if (f.endsWith(".html")) return "text/html";
        if (f.endsWith(".js")) return "text/javascript";
        if (f.endsWith(".css")) return "text/css";
        if (f.endsWith(".woff2")) return "font/woff2";
        return "text/plain";
    }
}
