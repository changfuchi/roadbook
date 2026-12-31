package io.github.changfuchi.rb3275;

import android.animation.ValueAnimator;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Insets;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowMetrics;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;
import android.widget.Toast;

/** 背景服務：切去導航、關掉螢幕都繼續定位。離開 3275 時畫出小球。 */
public final class Track extends Service implements Ball.Hand {
  static Track me;
  static int mode;               // 0 沒在記錄、1 記錄中、2 暫停
  static boolean nav, out;       // nav：沒在記錄但是按了導航，小球只顯示時速；out：正要切去導航，小球先出來
  private static final int ID = 3275, HOUR = 3600000;

  private final Handler h = new Handler(Looper.getMainLooper());
  private PowerManager power; private KeyguardManager key; private NotificationManager notes; private PowerManager.WakeLock lock; private Context ui; private WindowManager wm;
  private Ball ball; private Drop drop; private WindowManager.LayoutParams at; private ValueAnimator slide;
  private boolean gone, beat; private int told = -1, size; private int[] room = new int[6]; private long heldAt;

  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("s", Context.MODE_PRIVATE); }

  /* ---------- 網頁和外殼叫的 ---------- */
  static void set(Context c, int m) {
    Gps g = Gps.of(c); if (m == 1 && mode != 1) g.movedAt = SystemClock.elapsedRealtime(); mode = m; prefs(c).edit().putInt("mode", m).apply(); if (m != 0) nav = false;
    if (m != 0) run(c); else if (me != null && !nav) me.stopSelf();
    if (me != null) { me.heldAt = m == 2 ? SystemClock.elapsedRealtime() : 0; me.refresh(); } g.update();
  }
  static void leave(Context c) {
    Gps g = Gps.of(c); if (mode == 0) { if (!g.allowed()) return; nav = true; g.movedAt = SystemClock.elapsedRealtime(); } out = true; run(c); if (me != null) { me.gone = false; me.refresh(); } g.update();
  }
  /** 3275 回到畫面上：小球收起來 */
  static void front(Context c) { nav = out = false; if (me != null) { me.gone = false; if (mode == 0) me.stopSelf(); me.refresh(); } Gps.of(c).update(); }
  private static void run(Context c) { if (me == null) try { c.startForegroundService(new Intent(c, Track.class)); } catch (RuntimeException e) { Log.w("3275", "服務開不起來", e); } }

  /* ---------- 服務 ---------- */
  @Override public IBinder onBind(Intent i) { return null; }
  @Override public void onCreate() {
    super.onCreate(); me = this; power = getSystemService(PowerManager.class); key = getSystemService(KeyguardManager.class); notes = getSystemService(NotificationManager.class); lock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "3275:track"); lock.setReferenceCounted(false);
    NotificationChannel n = new NotificationChannel("track", "路線記錄", NotificationManager.IMPORTANCE_LOW); n.setDescription("記錄路線、顯示小球的時候會出現"); n.setShowBadge(false); notes.createNotificationChannel(n);
    ui = Build.VERSION.SDK_INT >= 30 ? createDisplayContext(getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY)).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null) : this; wm = (WindowManager) ui.getSystemService(WINDOW_SERVICE);
    IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF); f.addAction(Intent.ACTION_SCREEN_ON); f.addAction(Intent.ACTION_USER_PRESENT); registerReceiver(screen, f);
  }
  private final BroadcastReceiver screen = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { refresh(); Gps.of(c).update(); } };   // 螢幕開關：小球跟著收放，只看時速的時候關螢幕就不用定位
  @Override public int onStartCommand(Intent i, int flags, int id) {
    boolean back = i == null && mode == 0; if (back) { mode = prefs(this).getInt("mode", 0); Gps.of(this).load(); Gps.of(this).movedAt = SystemClock.elapsedRealtime(); }   // 被系統關掉又拉起來
    try { startForeground(ID, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); told = mode; }
    catch (RuntimeException e) { Log.w("3275", "不能在背景定位", e); if (back && mode == 1) lost(); nav = false; mode = back ? 0 : mode; stopSelf(); return START_NOT_STICKY; }
    if (mode == 0 && !nav) { stopSelf(); return START_NOT_STICKY; }
    h.removeCallbacks(tick); h.post(tick); Gps.of(this).update(); if (Main.it != null) Main.it.tell("live", "1"); return START_STICKY;
  }
  @Override public void onDestroy() {
    h.removeCallbacksAndMessages(null); hide(); if (lock.isHeld()) lock.release(); unregisterReceiver(screen); me = null; super.onDestroy(); Gps.of(this).update(); if (Main.it != null) Main.it.tell("live", "0");
  }
  @Override public void onTaskRemoved(Intent i) { if (mode == 0) { nav = false; stopSelf(); } }   // 從最近使用的清單滑掉：有在記錄才留著
  private Notification.Builder card() {
    PendingIntent p = PendingIntent.getActivity(this, 0, home(), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); return new Notification.Builder(this, "track").setSmallIcon(R.drawable.rec).setColor(0xFFE5392B).setContentIntent(p);
  }
  private Notification note() {
    Notification.Builder b = card().setContentTitle(mode == 1 ? "正在記錄路線" : mode == 2 ? "路線記錄暫停中" : "小球顯示中").setContentText("點一下回到 3275").setOngoing(true).setShowWhen(false).setCategory(Notification.CATEGORY_SERVICE);
    if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE); return b.build();
  }
  private void lost() { notes.notify(ID + 1, card().setContentTitle("路線記錄被手機關掉了").setContentText("點一下，從現在接著記").setAutoCancel(true).build()); }
  private Intent home() { return new Intent(this, Main.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("ball", true); }

  private final Runnable tick = new Runnable() {
    @Override public void run() { beat = !beat; refresh(); h.postDelayed(this, 1000 - SystemClock.uptimeMillis() % 1000); }
  };
  void refresh() {
    Gps g = Gps.of(this); long now = SystemClock.elapsedRealtime(), still = now - g.movedAt;
    if (mode == 1 && still > 6L * HOUR) { mode = 0; prefs(this).edit().putInt("mode", 0).apply(); g.update(); stopSelf(); }   // 六小時沒動就是忘了關。點都還在，打開 3275 會存好
    if (mode == 0 && nav && still > HOUR) { nav = false; stopSelf(); }
    if (mode == 2 && heldAt > 0 && !Main.shown && now - heldAt > 3L * HOUR) { stopSelf(); hide(); return; }   // 暫停很久沒回來，球先收起來
    if (mode == 1 && !lock.isHeld()) lock.acquire(); else if (mode != 1 && lock.isHeld()) lock.release();
    if (told >= 0 && told != mode && (mode != 0 || nav)) { told = mode; notes.notify(ID, note()); }
    boolean want = (out || !Main.shown) && !gone && (mode != 0 || nav) && Settings.canDrawOverlays(this) && power.isInteractive() && !key.isKeyguardLocked();
    if (want && ball == null) show(); else if (!want && ball != null) hide();
    if (ball == null) return; if (drop == null) { int[] r = spot(this, wm); if (r[2] != room[2] || r[3] != room[3]) { room = r; at.x = r[0]; at.y = r[1]; move(); } }   // 手機轉方向
    boolean none = now - g.lastAt > 6000 || !g.sat; double v = g.last == null || Double.isNaN(g.last[7]) ? 0 : g.last[7] * 3.6; ball.set(mode, none ? "–" : String.valueOf(Math.round(v < 2.5 ? 0 : v)), none, beat);
  }

  /* ---------- 小球 ---------- */
  static float scale(Context c) { return prefs(c).getFloat("size", 1); }
  static int side(Context c) { return Math.round(Ball.SIZE * scale(c) * c.getResources().getDisplayMetrics().density); }
  /** 小球停在哪裡：{左上角 x, y, 螢幕寬, 高, 上面留多少, 下面留多少} */
  static int[] spot(Context c, WindowManager wm) {
    int W, H, top, foot, s = side(c); float d = c.getResources().getDisplayMetrics().density;
    if (Build.VERSION.SDK_INT >= 30) { WindowMetrics m = wm.getMaximumWindowMetrics(); Rect r = m.getBounds(); Insets n = m.getWindowInsets().getInsetsIgnoringVisibility(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); W = r.width(); H = r.height(); top = n.top; foot = n.bottom; }
    else { Point p = new Point(); wm.getDefaultDisplay().getRealSize(p); W = p.x; H = p.y; top = Math.round(28 * d); foot = Math.round(48 * d); }
    SharedPreferences q = prefs(c); int free = Math.max(1, H - top - foot - s); return new int[] { q.getBoolean("left", false) ? 0 : W - s, top + Math.round(Math.max(0, Math.min(1, q.getFloat("y", .36f))) * free), W, H, top, foot };
  }
  private int dp(float x) { return Math.round(x * getResources().getDisplayMetrics().density); }
  private static WindowManager.LayoutParams layer(int w, int h, int more) {
    WindowManager.LayoutParams p = new WindowManager.LayoutParams(w, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | more, PixelFormat.TRANSLUCENT);
    p.gravity = Gravity.TOP | Gravity.LEFT; p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; return p;
  }
  private void show() {
    size = side(this); room = spot(this, wm); at = layer(size, size, 0); at.setTitle("3275"); at.x = room[0]; at.y = room[1]; ball = new Ball(ui, this, scale(this));
    try { wm.addView(ball, at); } catch (RuntimeException e) { Log.w("3275", "小球畫不出來", e); ball = null; return; }
    ball.setScaleX(.3f); ball.setScaleY(.3f); ball.animate().scaleX(1).scaleY(1).setDuration(280).setInterpolator(new OvershootInterpolator(2.2f));
  }
  private void hide() { if (slide != null) slide.cancel(); if (drop != null) { take(drop); drop = null; } if (ball != null) { take(ball); ball = null; } }
  private void take(View v) { try { wm.removeViewImmediate(v); } catch (RuntimeException e) { /* 已經不在了 */ } }
  private void move() { if (ball != null) try { wm.updateViewLayout(ball, at); } catch (RuntimeException e) { /* 剛好收起來 */ } }

  private int sx, sy;
  @Override public void grab() { if (slide != null) slide.cancel(); sx = at.x; sy = at.y; }
  @Override public void drag(float dx, float dy) {
    int W = room[2], H = room[3]; if (drop == null) { drop = new Drop(ui); WindowManager.LayoutParams p = layer(dp(Drop.W), dp(Drop.H), WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE); p.x = (W - p.width) / 2; p.y = H - room[5] - p.height - dp(6); try { wm.addView(drop, p); } catch (RuntimeException e) { drop = null; } }
    at.x = Math.max(-size / 4, Math.min(W - size * 3 / 4, sx + Math.round(dx))); at.y = Math.max(room[4], Math.min(H - room[5] - size, sy + Math.round(dy)));
    if (drop != null) { int gy = H - room[5] - dp(6) - dp(Drop.H) + dp(Drop.MID); boolean hot = Math.hypot(at.x + size / 2f - W / 2f, at.y + size / 2f - gy) < dp(62); if (hot) { at.x = (W - size) / 2; at.y = gy - size / 2; } drop.set(hot); } move();
  }
  @Override public void drop() {
    boolean bye = drop != null && drop.hot; if (drop != null) { take(drop); drop = null; }
    if (bye) { gone = true; if (mode == 0) { nav = false; stopSelf(); } else Toast.makeText(this, mode == 1 ? "小球收起來了，路線還在記" : "小球收起來了", Toast.LENGTH_SHORT).show(); hide(); Gps.of(this).update(); return; }
    boolean left = at.x + size / 2 < room[2] / 2; float free = Math.max(1, room[3] - room[4] - room[5] - size); prefs(this).edit().putBoolean("left", left).putFloat("y", (at.y - room[4]) / free).apply();
    slide = ValueAnimator.ofInt(at.x, left ? 0 : room[2] - size); slide.setDuration(180); slide.setInterpolator(new DecelerateInterpolator()); slide.addUpdateListener(a -> { at.x = (int) a.getAnimatedValue(); move(); }); slide.start();   // 自己靠到旁邊
  }
  @Override public void tap() { try { startActivity(home()); } catch (RuntimeException e) { Log.w("3275", "開不了 3275", e); } }
}
