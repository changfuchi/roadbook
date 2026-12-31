package io.github.changfuchi.rb3275;

import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** 安裝檔自己更新：從 3275 的網站抓新的安裝檔放好，等沒人在用、也沒在記錄時才換上去。要同一把鑰匙簽的，Android 才會收。 */
final class Update {
  static final int JOB = 32; static final long SOON = 600000, HOUR = 3600000; private static final int MOST = 30000000;
  private static volatile boolean busy, hurry;

  static boolean allowed(Context c) { return c.getPackageManager().canRequestPackageInstalls(); }
  private static long mine(Context c) { try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode(); } catch (PackageManager.NameNotFoundException e) { return Long.MAX_VALUE; } }

  /** code：網站說最新的是第幾版。now：使用者自己按了「更新」，抓好馬上裝；不然先放著，等沒人在用再裝 */
  static void start(Context x, String site, int code, boolean now) {
    Context c = x.getApplicationContext(); if (code <= mine(c) || !allowed(c) || (!now && Build.VERSION.SDK_INT < 31)) return; if (now) hurry = true; if (busy) return; busy = true;
    new Thread(() -> {
      try { SharedPreferences p = Track.prefs(c); if (p.getInt("upcode", 0) < code || p.getBoolean("upask", false) || c.getPackageManager().getPackageInstaller().getSessionInfo(p.getInt("upid", 0)) == null) fetch(c, site, code); if (hurry) swap(c, true); else later(c, SOON); }
      catch (IOException | RuntimeException e) { failed(c, String.valueOf(e)); } finally { busy = hurry = false; }
    }, "update").start();
  }

  private static void fetch(Context c, String site, int code) throws IOException {
    File f = new File(c.getCacheDir(), "new.apk"); HttpURLConnection h = (HttpURLConnection) new URL(site + "3275.apk?v=" + code).openConnection(); h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setUseCaches(false);
    try { if (h.getResponseCode() != 200) throw new IOException("抓不到 " + h.getResponseCode()); try (InputStream i = h.getInputStream(); OutputStream o = new FileOutputStream(f)) { pour(i, o); } } finally { h.disconnect(); }
    PackageInfo k = c.getPackageManager().getPackageArchiveInfo(f.getPath(), 0); if (k == null || !c.getPackageName().equals(k.packageName) || k.getLongVersionCode() <= mine(c)) throw new IOException("抓到的不是新版");
    PackageInstaller q = c.getPackageManager().getPackageInstaller(); for (PackageInstaller.SessionInfo s : q.getMySessions()) try { q.abandonSession(s.getSessionId()); } catch (RuntimeException e) { /* 已經沒了 */ }
    PackageInstaller.SessionParams a = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL); a.setAppPackageName(c.getPackageName()); a.setSize(f.length()); if (Build.VERSION.SDK_INT >= 31) a.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
    int id = q.createSession(a); try (PackageInstaller.Session s = q.openSession(id); InputStream i = new FileInputStream(f); OutputStream o = s.openWrite("3275", 0, f.length())) { pour(i, o); s.fsync(o); }
    f.delete(); Track.prefs(c).edit().putInt("upid", id).putInt("upcode", (int) k.getLongVersionCode()).remove("upask").apply(); Log.i("3275", "第 " + k.getLongVersionCode() + " 版放好了");
  }
  private static void pour(InputStream i, OutputStream o) throws IOException { byte[] b = new byte[65536]; int all = 0; for (int n; (n = i.read(b)) > 0; ) { if ((all += n) > MOST) throw new IOException("檔案太大"); o.write(b, 0, n); } }

  /** 換上去。系統會把 3275 關掉再裝，所以只在使用者按了更新、或沒人在用的時候叫 */
  static void swap(Context c, boolean now) throws IOException {
    SharedPreferences p = Track.prefs(c); int id = p.getInt("upid", 0); p.edit().putLong("upnow", now ? System.currentTimeMillis() : 0).commit();
    PendingIntent r = PendingIntent.getBroadcast(c, id, new Intent(c, Done.class), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));   // 結果由系統填進去，所以要可以改
    try (PackageInstaller.Session s = c.getPackageManager().getPackageInstaller().openSession(id)) { s.commit(r.getIntentSender()); }
  }
  static void later(Context c, long ms) { c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(JOB, new ComponentName(c, Swap.class)).setMinimumLatency(ms).setOverrideDeadline(ms * 6).build()); }
  static void failed(Context c, String why) { Log.w("3275", "更新沒成功 " + why); Track.prefs(c).edit().remove("upid").remove("upcode").remove("upnow").apply(); Main m = Main.it; if (m != null) m.tell("update", "0"); }
}
