package com.levi20003.englishgym;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/** English Gym for Android: the app's own files in a WebView, plus the phone's voice, microphone, file picker and browser. */
public class MainActivity extends Activity {
    // Reserved by Google for content that ships inside an app. It must never change: saved progress belongs to this address.
    static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/";
    private static final int PICK = 1, SAVE = 2, MIC = 3, NOTIFY = 4, ALLOW = 5;
    private static MainActivity shown;

    private WebView web;
    private ValueCallback<Uri[]> picking;
    private String saving;
    private String authUrl = "";
    private TextToSpeech tts;
    private boolean ttsReady, ttsFailed;
    private Runnable whenReady;
    private SpeechRecognizer ear;
    private boolean listening, announced;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        shown = this;
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setBackgroundColor(systemDark() ? 0xff18131f : 0xfff9f1e8);
        web.addJavascriptInterface(new Bridge(), "EGAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { picking = null; return false; }
                return true;
            }
        });
        FrameLayout frame = new FrameLayout(this);
        frame.addView(web);
        setContentView(frame);
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override public void onInit(final int status) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    ttsReady = status == TextToSpeech.SUCCESS;
                    ttsFailed = !ttsReady;
                    if (whenReady != null) { Runnable r = whenReady; whenReady = null; r.run(); }
                } });
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { spoken(id, true); }
            @Override public void onError(String id) { spoken(id, false); }
        });
        takeAuth(getIntent());
        web.loadUrl(HOME);
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (takeAuth(i)) js("if(window.egAuthBack){var u=EGAndroid.takeAuthUrl();if(u)egAuthBack(u)}");
    }

    private synchronized boolean takeAuth(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !Intent.ACTION_VIEW.equals(i.getAction()) || !"englishgym".equals(u.getScheme())) return false;
        i.setData(null);
        authUrl = u.toString();
        return true;
    }

    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        js("if(window.EG_APP)EG_APP.systemDark(" + systemDark() + ")");
    }

    private boolean systemDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    /** Back goes to Today first, then leaves the app. */
    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){if(typeof view==='undefined'||view==='today')return false;go('today');return true})()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"true".equals(r)) moveTaskToBack(true); }
        });
    }

    @Override protected void onPause() {
        super.onPause();
        tts.stop();
        endListening(null);
    }

    @Override protected void onDestroy() {
        if (shown == this) shown = null;
        endListening(null);
        tts.shutdown();
        web.destroy();
        super.onDestroy();
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { web.evaluateJavascript(code, null); } });
    }

    private void event(String name, Object... pairs) {
        try {
            JSONObject o = new JSONObject();
            for (int i = 0; i < pairs.length; i += 2) o.put((String) pairs[i], pairs[i + 1]);
            js("if(window.egEvent)egEvent(" + JSONObject.quote(name) + "," + o.toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")");
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    /* ---------- the app's own files; everything else opens in the browser ---------- */
    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath() == null || u.getPath().equals("/") ? "index.html" : u.getPath().substring(1);
            Map<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-cache");
            try {
                InputStream in = getAssets().open("app/" + p);
                return new WebResourceResponse(type(p), p.endsWith(".png") || p.endsWith(".woff2") ? null : "utf-8", 200, "OK", h, in);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
            }
        }
        // Overrides the Android 7 method; the build uses the Android 6 library, which doesn't know it, so no @Override here.
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (HOST.equals(r.getUrl().getHost())) return false;
            browse(r.getUrl());
            return true;
        }
    }

    static String type(String p) {
        return p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".woff2") ? "font/woff2" : p.endsWith(".png") ? "image/png" : p.endsWith(".json") ? "application/json" : "application/octet-stream";
    }

    private void browse(Uri u) {
        if (!"https".equals(u.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException e) { js("toast(T('No browser found on this phone.'))"); }
    }

    /* ---------- what the page may ask for ---------- */
    private class Bridge {
        @JavascriptInterface public boolean systemDark() { return MainActivity.this.systemDark(); }
        @JavascriptInterface public String takeAuthUrl() { synchronized (MainActivity.this) { String u = authUrl; authUrl = ""; return u; } }
        @JavascriptInterface public boolean canListen() { return SpeechRecognizer.isRecognitionAvailable(MainActivity.this); }
        @JavascriptInterface public void setLang(String lang) { Reminder.setLang(MainActivity.this, lang); }
        @JavascriptInterface public int reminder() { return Reminder.hour(MainActivity.this); }
        @JavascriptInterface public void setReminder(final int hour) {
            runOnUiThread(new Runnable() { @Override public void run() {
                Reminder.set(MainActivity.this, hour);
                if (hour >= 0 && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Reminder.PERMISSION) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{Reminder.PERMISSION}, NOTIFY);
            } });
        }
        @JavascriptInterface public void practised(String day) { Reminder.practised(MainActivity.this, day); }
        @JavascriptInterface public void open(final String url) { runOnUiThread(new Runnable() { @Override public void run() { browse(Uri.parse(url)); } }); }
        @JavascriptInterface public void setDark(final boolean dark) { runOnUiThread(new Runnable() { @Override public void run() { bars(dark); } }); }
        @JavascriptInterface public void speak(final String id, final String text, final String variety, final int voice, final float rate) {
            runOnUiThread(new Runnable() { @Override public void run() { say(id, text, variety, voice, rate); } });
        }
        @JavascriptInterface public void stopSpeak() { runOnUiThread(new Runnable() { @Override public void run() { whenReady = null; tts.stop(); } }); }
        @JavascriptInterface public void listen() { runOnUiThread(new Runnable() { @Override public void run() { startListening(); } }); }
        @JavascriptInterface public void stopListen() {
            runOnUiThread(new Runnable() { @Override public void run() { if (listening) { listening = false; if (ear != null) ear.stopListening(); } else endListening(null); } });
        }
        @JavascriptInterface public void checkUpdate() {
            new Thread(new Runnable() { @Override public void run() {
                Updater.Found f = Updater.check(MainActivity.this);
                event("update", "state", f.state, "version", f.version, "notes", f.notes);
            } }).start();
        }
        /** copy: the progress at this moment, kept in the app's own files in case the last seconds didn't reach the web storage. */
        @JavascriptInterface public void installUpdate(String copy) {
            try {
                FileOutputStream o = new FileOutputStream(copyFile());
                try { o.write(copy.getBytes("UTF-8")); o.getFD().sync(); } finally { o.close(); }
            } catch (IOException e) { event("update", "state", "failed"); return; } // no copy, no update
            runOnUiThread(new Runnable() { @Override public void run() { startUpdate(); } });
        }
        @JavascriptInterface public String copy() {
            try {
                byte[] b = new byte[(int) copyFile().length()];
                java.io.DataInputStream in = new java.io.DataInputStream(new FileInputStream(copyFile()));
                try { in.readFully(b); } finally { in.close(); }
                return new String(b, "UTF-8");
            } catch (IOException e) { return ""; }
        }
        @JavascriptInterface public void dropCopy() { copyFile().delete(); }
        @JavascriptInterface public void saveFile(final String name, final String data) {
            runOnUiThread(new Runnable() { @Override public void run() {
                saving = data;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, SAVE); } catch (ActivityNotFoundException e) { saving = null; event("saved", "ok", false); }
            } });
        }
    }

    /* ---------- updates ---------- */
    private File copyFile() { return new File(getFilesDir(), "before-update.json"); }

    private void startUpdate() {
        if (!Updater.allowed(this)) {
            try { startActivityForResult(new Intent("android.settings.MANAGE_UNKNOWN_APP_SOURCES", Uri.parse("package:" + getPackageName())), ALLOW); }
            catch (ActivityNotFoundException e) { event("update", "state", "failed"); }
            return;
        }
        new Thread(new Runnable() { @Override public void run() {
            try { Updater.install(MainActivity.this); } catch (Exception e) { android.util.Log.w("EnglishGym", "Update not started", e); event("update", "state", "failed"); }
        } }).start();
    }

    /** From the installer: the update was refused or didn't work, so the app simply carries on. */
    static void updateEnded(String state) { if (shown != null) shown.event("update", "state", state); }

    private void bars(boolean dark) {
        getWindow().setStatusBarColor(Color.parseColor(dark ? "#18131f" : "#f9f1e8"));
        getWindow().setNavigationBarColor(Color.parseColor(dark ? "#18131f" : "#f9f1e8"));
        web.setBackgroundColor(dark ? 0xff18131f : 0xfff9f1e8);
        int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10; // 0x10: dark icons on a light navigation bar
        getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : light);
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (request == ALLOW) {
            if (Updater.allowed(this)) startUpdate(); else event("update", "state", "notallowed");
            return;
        }
        if (request == PICK && picking != null) {
            picking.onReceiveValue(u == null ? null : new Uri[]{u});
            picking = null;
        } else if (request == SAVE) {
            String text = saving;
            saving = null;
            if (u == null || text == null) { event("saved", "ok", false, "cancelled", u == null); return; }
            try {
                OutputStream o = getContentResolver().openOutputStream(u);
                try { o.write(text.getBytes("UTF-8")); } finally { o.close(); }
                event("saved", "ok", true);
            } catch (Exception e) { event("saved", "ok", false); }
        }
    }

    /* ---------- the phone's voice ---------- */
    private void spoken(String id, boolean ok) { event("tts", "id", id, "ok", ok); }

    private void say(final String id, final String text, final String variety, final int voice, final float rate) {
        if (ttsFailed) { spoken(id, false); return; }
        if (!ttsReady) { whenReady = new Runnable() { @Override public void run() { say(id, text, variety, voice, rate); } }; return; }
        Locale want = "US".equals(variety) ? Locale.US : Locale.UK;
        int have = tts.setLanguage(want);
        if (have == TextToSpeech.LANG_MISSING_DATA || have == TextToSpeech.LANG_NOT_SUPPORTED) have = tts.setLanguage(Locale.ENGLISH);
        if (have == TextToSpeech.LANG_MISSING_DATA || have == TextToSpeech.LANG_NOT_SUPPORTED) { spoken(id, false); return; }
        List<Voice> all = new ArrayList<Voice>();
        try {
            for (Voice v : tts.getVoices())
                if (v.getLocale().getLanguage().equals("en") && v.getLocale().getCountry().equals(want.getCountry()) && !v.isNetworkConnectionRequired() && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) all.add(v);
        } catch (RuntimeException e) { all.clear(); } // some speech engines fail here; the default English voice still works
        Collections.sort(all, new Comparator<Voice>() { @Override public int compare(Voice a, Voice b) { return a.getName().compareTo(b.getName()); } });
        if (!all.isEmpty()) tts.setVoice(all.get(voice % all.size()));
        tts.setSpeechRate(rate);
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) spoken(id, false);
    }

    /* ---------- the phone's speech recognition ---------- */
    private void startListening() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC); return; }
        endEar();
        listening = true;
        announced = false;
        ear = SpeechRecognizer.createSpeechRecognizer(this);
        ear.setRecognitionListener(new Ear());
        hear();
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (code == NOTIFY && (results.length == 0 || results[0] != PackageManager.PERMISSION_GRANTED)) {
            Reminder.set(this, -1);
            js("toast(T('Notifications are not allowed, so the reminder stays off.'));if(view==='profile')render()");
        }
        if (code != MIC) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) startListening(); else event("listen", "state", "idle", "error", "not_granted");
    }

    private void hear() {
        ear.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-GB")
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName())
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true));
    }

    private void endEar() { if (ear != null) { ear.destroy(); ear = null; } }

    private void endListening(String error) {
        listening = false;
        if (ear == null) return;
        endEar();
        if (error == null) event("listen", "state", "idle"); else event("listen", "state", "idle", "error", error);
    }

    private class Ear implements RecognitionListener {
        private String first(Bundle b) { ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); return l == null || l.isEmpty() ? "" : l.get(0); }
        @Override public void onReadyForSpeech(Bundle b) { if (!announced) { announced = true; event("listen", "state", "listening"); } }
        @Override public void onPartialResults(Bundle b) { String t = first(b); if (!t.isEmpty()) event("listen", "partial", t); }
        @Override public void onResults(Bundle b) {
            String t = first(b);
            if (!t.isEmpty()) event("listen", "final", t);
            if (listening) hear(); else endListening(null); // a pause ends one result; keep going until Stop
        }
        @Override public void onError(int e) {
            boolean quiet = e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
            if (quiet && listening && announced) hear();
            else endListening(e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not_granted" : quiet ? null : "unavailable");
        }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float v) { }
        @Override public void onBufferReceived(byte[] b) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int t, Bundle b) { }
    }
}
