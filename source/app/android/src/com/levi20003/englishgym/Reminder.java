package com.levi20003.englishgym;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.lang.reflect.Constructor;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** One friendly notification a day at the hour the person chose, and none on days they already practised. */
public class Reminder extends BroadcastReceiver {
    static final String PERMISSION = "android.permission.POST_NOTIFICATIONS", CHANNEL = "daily", FIRE = "com.levi20003.englishgym.REMIND";
    /** Channel name, title, then the lines. Hungarian unless the page says otherwise. */
    private static final String[] HU = {"Napi emlékeztető", "Rep készen áll, ha te is", "Öt kérdés kb. 2 perc.", "Várnak a mai szavaid.", "Mára egy rövid kör is elég.", "Egy rövid kör, és formában marad az angolod."};
    private static final String[] EN = {"Daily reminder", "Rep is ready when you are", "Five questions take about 2 minutes.", "Your words for today are ready.", "One small round is enough for today.", "A short round now keeps your English warm."};

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("reminder", Context.MODE_PRIVATE); }
    static void setLang(Context c, String lang) { prefs(c).edit().putString("lang", lang).apply(); }
    private static String[] texts(Context c) { return "en".equals(prefs(c).getString("lang", "hu")) ? EN : HU; }
    static int hour(Context c) { return prefs(c).getInt("hour", -1); }
    static void practised(Context c, String day) {
        prefs(c).edit().putString("last", day).apply();
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(1);
    }
    static void set(Context c, int hour) {
        prefs(c).edit().putInt("hour", hour).apply();
        schedule(c);
    }
    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction(FIRE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    /** The phone may deliver it a few minutes late to save battery; an exact alarm isn't needed here. */
    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(alarm(c));
        int hour = hour(c);
        if (hour < 0) return;
        Calendar t = Calendar.getInstance();
        t.set(Calendar.HOUR_OF_DAY, hour);
        t.set(Calendar.MINUTE, 0);
        t.set(Calendar.SECOND, 0);
        t.set(Calendar.MILLISECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis()) t.add(Calendar.DAY_OF_YEAR, 1);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), alarm(c));
    }

    @Override public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction()) && Updater.prefs(c).getBoolean("running", false)) {
            // Android closes the app for the update and doesn't let it open itself again, so offer the way back.
            Updater.prefs(c).edit().clear().apply();
            Updater.file(c).delete();
            boolean en = "en".equals(prefs(c).getString("lang", "hu"));
            post(c, 2, en ? "English Gym is up to date" : "Az English Gym frissült", en ? "Tap to carry on." : "Koppints ide a folytatáshoz.");
        }
        if (FIRE.equals(i.getAction()) && hour(c) >= 0) {
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            if (!today.equals(prefs(c).getString("last", ""))) show(c);
        }
        schedule(c); // the next day, and again after a restart, an update or a changed clock
    }

    private static void show(Context c) {
        String[] s = texts(c);
        post(c, 1, s[1], s[2 + Calendar.getInstance().get(Calendar.DAY_OF_YEAR) % (s.length - 2)]);
    }

    /** Shows nothing when the person hasn't allowed notifications. */
    private static void post(Context c, int id, String title, String text) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        String[] s = texts(c);
        try {
            // Channels arrived in Android 8; the build uses the Android 6 library, so they are reached by name.
            Class<?> ch = Class.forName("android.app.NotificationChannel");
            Constructor<?> k = ch.getConstructor(String.class, CharSequence.class, int.class);
            NotificationManager.class.getMethod("createNotificationChannel", ch).invoke(nm, k.newInstance(CHANNEL, s[0], 3));
            Notification.Builder b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, CHANNEL);
            PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            nm.notify(id, b.setSmallIcon(R.drawable.ic_rep).setColor(0xff5a43c4).setContentTitle(title)
                .setContentText(text).setContentIntent(open).setAutoCancel(true).build());
        } catch (Exception e) { android.util.Log.w("EnglishGym", "No notification shown", e); }
    }
}
