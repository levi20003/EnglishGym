package com.levi20003.englishgym;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Base64;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import org.json.JSONObject;

/**
 * Finds a newer version, downloads it, and hands it to Android's own installer.
 * The version list must be signed with our update key, and the download must match the size and fingerprint in it.
 * Android then checks by itself that the new version carries the same app signature.
 */
public class Updater extends BroadcastReceiver {
    static final String STATUS = "com.levi20003.englishgym.UPDATE_STATUS";
    private static final String TAG = "EnglishGym";
    private static final long MAX = 60L * 1024 * 1024;

    /** What a check found. */
    static class Found {
        String state = "none", version = "", notes = "{}";
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("update", Context.MODE_PRIVATE); }
    static File file(Context c) { return new File(c.getCacheDir(), "update.apk"); }

    /** Not on the main thread. Without a connection the answer is "offline" and nothing else happens. */
    static synchronized Found check(Context c) {
        Found f = new Found();
        try {
            JSONObject src = new JSONObject(new String(all(c.getAssets().open("app/update-source.json"), 10000), "UTF-8"));
            String address = src.optString("url");
            if (address.isEmpty()) { f.state = "off"; return f; }
            byte[] signed;
            try { signed = fetch(address); } catch (IOException e) { f.state = "offline"; return f; }
            JSONObject m = open(new String(signed, "UTF-8"), src.getString("key"));
            JSONObject part = m.optJSONObject("android");
            f.version = m.getString("version");
            if (part == null || code(f.version) <= code(c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName)) {
                file(c).delete();
                return f;
            }
            JSONObject notes = m.optJSONObject("notes");
            if (notes != null) f.notes = notes.toString();
            String sha = part.getString("sha256"), name = part.getString("file");
            long size = part.getLong("size");
            if (!name.matches("[A-Za-z0-9][A-Za-z0-9._-]*") || size <= 0 || size > MAX) throw new SecurityException("bad file entry");
            if (!matches(file(c), size, sha)) {
                try { download(new URL(new URL(address), name), file(c), size); } catch (IOException e) { file(c).delete(); f.state = "offline"; return f; }
                if (!matches(file(c), size, sha)) { file(c).delete(); throw new SecurityException("download does not match"); }
            }
            prefs(c).edit().putString("sha", sha).putLong("size", size).apply();
            f.state = "ready";
        } catch (Exception e) {
            Log.w(TAG, "Update refused", e);
            f.state = "bad";
        }
        return f;
    }

    static int code(String v) {
        String[] p = v.split("\\.");
        if (p.length != 3) throw new IllegalArgumentException("version " + v);
        return Integer.parseInt(p[0]) * 10000 + Integer.parseInt(p[1]) * 100 + Integer.parseInt(p[2]);
    }

    /** The content of a signed list; anything with a wrong signature is refused. */
    static JSONObject open(String envelope, String key) throws Exception {
        JSONObject o = new JSONObject(envelope);
        byte[] payload = Base64.decode(o.getString("payload"), Base64.DEFAULT);
        PublicKey k = KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.decode(key, Base64.DEFAULT)));
        Signature s = Signature.getInstance("SHA256withECDSA");
        s.initVerify(k);
        s.update(payload);
        if (!s.verify(Base64.decode(o.getString("sig"), Base64.DEFAULT))) throw new SecurityException("wrong signature");
        return new JSONObject(new String(payload, "UTF-8"));
    }

    private static HttpURLConnection connect(URL u) throws IOException {
        if (!"https".equals(u.getProtocol())) throw new SecurityException("https only");
        HttpURLConnection h = (HttpURLConnection) u.openConnection();
        h.setConnectTimeout(10000);
        h.setReadTimeout(20000);
        h.setUseCaches(false);
        if (h.getResponseCode() != 200) { int r = h.getResponseCode(); h.disconnect(); throw new IOException("answer " + r); }
        return h;
    }

    private static byte[] fetch(String address) throws IOException {
        HttpURLConnection h = connect(new URL(address));
        try { return all(h.getInputStream(), 200000); } finally { h.disconnect(); }
    }

    private static byte[] all(InputStream in, int max) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > max) throw new IOException("too long"); }
            return o.toByteArray();
        } finally { in.close(); }
    }

    private static void download(URL u, File to, long size) throws IOException {
        HttpURLConnection h = connect(u);
        try {
            InputStream in = h.getInputStream();
            OutputStream o = new FileOutputStream(to);
            try {
                byte[] b = new byte[32768];
                long got = 0;
                for (int n; (n = in.read(b)) > 0; ) { got += n; if (got > size) throw new IOException("too long"); o.write(b, 0, n); }
            } finally { o.close(); in.close(); }
        } finally { h.disconnect(); }
    }

    static boolean matches(File f, long size, String sha) throws Exception {
        if (f.length() != size) return false;
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        InputStream in = new FileInputStream(f);
        try { byte[] b = new byte[32768]; for (int n; (n = in.read(b)) > 0; ) d.update(b, 0, n); } finally { in.close(); }
        StringBuilder s = new StringBuilder();
        for (byte x : d.digest()) s.append(String.format("%02x", x));
        return s.toString().equals(sha);
    }

    /** Android asks once whether this app may install updates. Added in Android 8, so it is reached by name. */
    static boolean allowed(Context c) {
        try { return (Boolean) PackageManager.class.getMethod("canRequestPackageInstalls").invoke(c.getPackageManager()); } catch (Exception e) { return true; }
    }

    /** Not on the main thread. The result arrives in onReceive; after a successful update Android closes the app. */
    static void install(Context c) throws Exception {
        File f = file(c);
        long size = prefs(c).getLong("size", -1);
        if (!matches(f, size, prefs(c).getString("sha", ""))) throw new IOException("the downloaded file is gone");
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        p.setSize(size);
        // Android 12+: 2 = don't ask again when Android allows an app to update itself. Otherwise Android shows its question.
        if (Build.VERSION.SDK_INT >= 31) try { p.getClass().getMethod("setRequireUserAction", int.class).invoke(p, 2); } catch (Exception e) { Log.w(TAG, "Android will ask", e); }
        int id = pi.createSession(p);
        PackageInstaller.Session s = pi.openSession(id);
        try {
            OutputStream o = s.openWrite("app", 0, size);
            InputStream in = new FileInputStream(f);
            try { byte[] b = new byte[32768]; for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n); s.fsync(o); } finally { in.close(); o.close(); }
            prefs(c).edit().putBoolean("running", true).commit();
            // The installer adds its answer to this intent, so it has to be changeable (0x02000000 = FLAG_MUTABLE, Android 12+).
            Intent i = new Intent(c, Updater.class).setAction(STATUS);
            s.commit(PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? 0x02000000 : 0)).getIntentSender());
        } catch (Exception e) {
            s.abandon();
            prefs(c).edit().remove("running").commit();
            throw e;
        } finally { s.close(); }
    }

    @Override public void onReceive(Context c, Intent i) {
        if (!STATUS.equals(i.getAction())) return;
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
            try { c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (RuntimeException e) { MainActivity.updateEnded("failed"); }
        } else if (st != PackageInstaller.STATUS_SUCCESS) {
            Log.w(TAG, "Update not installed: " + st + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            prefs(c).edit().remove("running").apply();
            MainActivity.updateEnded(st == PackageInstaller.STATUS_FAILURE_ABORTED ? "cancelled" : "failed");
        }
    }
}
