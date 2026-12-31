package io.github.changfuchi.rb3275;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.FileWriter;
import java.io.IOException;
import java.util.ArrayList;

/** 手機定位：網頁、記錄、小球共用這一份。記錄中的每一點都寫進檔案，網頁關掉了也補得回來。 */
final class Gps implements LocationListener, SensorEventListener {
  interface Ear { void fix(double[] f); }

  private static Gps it;
  static synchronized Gps of(Context c) { if (it == null) it = new Gps(c.getApplicationContext()); return it; }

  /** 一點：時間（毫秒）、緯度、經度、海拔、誤差、海拔誤差、方向、速度（公尺／秒）、這一秒最大的傾角（左傾是正的） */
  static final int N = 9;
  Ear page;                     // 網頁
  boolean asked;                // 網頁要定位
  double[] last; long lastAt;   // 最後一點；lastAt 是開機到現在的毫秒
  boolean sat;                  // 最後一點是不是衛星定位
  long movedAt;                 // 最後一次在動（開機到現在的毫秒）

  private final Context c;
  private final LocationManager lm;
  private final SensorManager sm;
  private final PowerManager pm;
  private final ArrayList<double[]> log = new ArrayList<>();
  private final File file;
  private FileWriter out;
  private boolean on, sense;
  private long satAt = -99999, turnAt; private int pace; private Location anchor;
  private final float[] up = new float[3];
  private double yaw, tilt = Double.NaN;

  private Gps(Context c) {
    this.c = c; lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE); sm = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE); pm = c.getSystemService(PowerManager.class); file = new File(c.getFilesDir(), "track.txt");
  }
  boolean allowed() { return c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED; }
  boolean enabled() { return lm.isLocationEnabled(); }

  /** 該不該開 GPS：正在記錄、小球要顯示時速，或是 3275 在畫面上而且網頁要。其他時候都關掉，省電 */
  void update() {
    boolean want = allowed() && (Track.mode == 1 || (Track.nav && pm.isInteractive()) || (asked && Main.shown)); int ms = Track.mode == 1 && !Main.shown && SystemClock.elapsedRealtime() - movedAt > 300000 ? 5000 : 1000;   // 停了五分鐘以上，五秒看一次就好
    if (want && (!on || ms != pace)) {
      if (on) lm.removeUpdates(this); on = true; pace = ms; String more = Build.VERSION.SDK_INT >= 31 ? LocationManager.FUSED_PROVIDER : LocationManager.NETWORK_PROVIDER;
      for (String p : new String[] { LocationManager.GPS_PROVIDER, more }) try { if (lm.getAllProviders().contains(p)) lm.requestLocationUpdates(p, ms, 0, this, Looper.getMainLooper()); } catch (RuntimeException e) { /* 這支手機沒有這一種 */ }
    } else if (!want && on) { on = false; lm.removeUpdates(this); }
    boolean s = on && Track.mode == 1; if (s == sense) return; sense = s; yaw = 0; turnAt = 0; tilt = Double.NaN;
    if (!s) { sm.unregisterListener(this); return; }
    Sensor g = sm.getDefaultSensor(Sensor.TYPE_GYROSCOPE), a = sm.getDefaultSensor(Sensor.TYPE_GRAVITY);
    if (g != null && a != null) { sm.registerListener(this, a, SensorManager.SENSOR_DELAY_UI); sm.registerListener(this, g, SensorManager.SENSOR_DELAY_UI); }
  }

  @Override public void onLocationChanged(Location l) {
    long n = SystemClock.elapsedRealtime(), age = Math.max(0, n - l.getElapsedRealtimeNanos() / 1000000L); boolean s = LocationManager.GPS_PROVIDER.equals(l.getProvider());
    if (s) satAt = n; else if (n - satAt < 5000 || age > 15000) return;   // 收得到衛星就只用衛星
    double t = System.currentTimeMillis() - age; if (last != null && t <= last[0] && last[0] - t < 60000) return;
    if ((l.hasSpeed() && l.getSpeed() > 1.2f) || anchor == null || (l.getAccuracy() < 40 && anchor.distanceTo(l) > 60)) { anchor = l; movedAt = n; }
    double[] f = { t, l.getLatitude(), l.getLongitude(), l.hasAltitude() ? l.getAltitude() : Double.NaN, l.hasAccuracy() ? l.getAccuracy() : 99, l.hasVerticalAccuracy() ? l.getVerticalAccuracyMeters() : Double.NaN, l.hasBearing() ? l.getBearing() : Double.NaN, l.hasSpeed() ? l.getSpeed() : Double.NaN, tilt };
    tilt = Double.NaN; last = f; lastAt = n; sat = s; if (Track.mode == 1) keep(f); if (page != null) page.fix(f); if (Track.me != null) Track.me.refresh(); update();
  }
  @Override public void onProviderDisabled(String p) { }
  @Override public void onProviderEnabled(String p) { }
  @Override public void onStatusChanged(String p, int s, Bundle b) { }

  /** 傾角 = 速度 × 轉彎快慢 ÷ 重力，跟手機怎麼架沒關係 */
  @Override public void onSensorChanged(SensorEvent e) {
    if (e.sensor.getType() == Sensor.TYPE_GRAVITY) { System.arraycopy(e.values, 0, up, 0, 3); return; }
    double m = Math.sqrt(up[0] * up[0] + up[1] * up[1] + up[2] * up[2]); if (m < 5) return;
    double w = (e.values[0] * up[0] + e.values[1] * up[1] + e.values[2] * up[2]) / m, dt = turnAt == 0 ? 0 : Math.min(.5, (e.timestamp - turnAt) / 1e9); turnAt = e.timestamp; yaw += (w - yaw) * (1 - Math.exp(-dt / .4));
    double v = last == null || Double.isNaN(last[7]) ? 0 : last[7]; if (v < 5) return;
    double a = Math.toDegrees(Math.atan(v * yaw / 9.81)); if (Double.isNaN(tilt) || Math.abs(a) > Math.abs(tilt)) tilt = a;
  }
  @Override public void onAccuracyChanged(Sensor s, int a) { }

  /* ---------- 記錄的檔案 ---------- */
  private void keep(double[] f) {
    synchronized (log) { log.add(f); }
    try { if (out == null) out = new FileWriter(file, true); StringBuilder b = new StringBuilder(); for (double x : f) b.append(x).append(' '); out.write(b.append('\n').toString()); out.flush(); } catch (IOException e) { /* 空間滿了，記憶體裡還有 */ }
  }
  /** 新的一趟：前一趟的點不要了 */
  void fresh() { synchronized (log) { log.clear(); } try { if (out != null) out.close(); } catch (IOException e) { /* 沒關係 */ } out = null; file.delete(); }
  /** 程式被系統關掉又打開：把檔案裡的點讀回來 */
  void load() {
    synchronized (log) {
      if (!log.isEmpty() || !file.exists()) return;
      try (BufferedReader r = new BufferedReader(new FileReader(file))) {
        for (String s; (s = r.readLine()) != null;) try { String[] a = s.trim().split(" "); if (a.length != N) continue; double[] f = new double[N]; for (int i = 0; i < N; i++) f[i] = Double.parseDouble(a[i]); log.add(f); } catch (NumberFormatException e) { /* 寫到一半的那行 */ }
      } catch (IOException e) { /* 讀不到就從現在開始 */ }
    }
  }
  /** t 之後的點，一次最多 3000 個 */
  String since(double t) {
    StringBuilder b = new StringBuilder("[");
    synchronized (log) { int i = log.size(); while (i > 0 && log.get(i - 1)[0] > t) i--; for (int n = 0; i < log.size() && n < 3000; i++, n++) { if (n > 0) b.append(','); b.append(json(log.get(i))); } }
    return b.append(']').toString();
  }
  static String json(double[] f) {
    StringBuilder b = new StringBuilder("["); for (int i = 0; i < f.length; i++) { if (i > 0) b.append(','); if (Double.isNaN(f[i])) b.append("null"); else if (i == 0) b.append((long) f[i]); else { double k = i < 3 ? 1e7 : 100; b.append(Math.round(f[i] * k) / k); } } return b.append(']').toString();
  }
}
