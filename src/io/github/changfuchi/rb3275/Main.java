package io.github.changfuchi.rb3275;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.verify.domain.DomainVerificationManager;
import android.content.pm.verify.domain.DomainVerificationUserState;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONException;
import org.json.JSONObject;

/** 外殼：裡面是 3275 的網站，網頁用 window.Rb3275 叫手機的定位、小球、說話、聽寫、分享、存檔。 */
public final class Main extends Activity {
  static Main it; static boolean shown;
  static final String HOME = "https://changfuchi.github.io/roadbook/", MAPS = "com.google.android.apps.maps";
  private static final String[] KINDS = { "gps", "note", "mic", "cam", "ball", "loc", "app", "link", "power", "inst" };   // 權限代號，位置就是 requestCode
  private static final int PICK = 90;

  private String site = HOME, url, gift = ""; private FrameLayout box; private WebView web; private View cover; private boolean busy, tap; private long pinged;
  private ValueCallback<Uri[]> picking; private PermissionRequest lens; private String lang; private Voice voice; private Out out;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); it = this; tap = b == null && getIntent().getBooleanExtra("ball", false);
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) { WebView.setWebContentsDebuggingEnabled(true); String s = getIntent().getStringExtra("site"); if (s != null) Track.prefs(this).edit().putString("site", s).apply(); site = Track.prefs(this).getString("site", HOME); }   // 測試版可以換成本機的網站
    box = new FrameLayout(this); setContentView(box); voice = new Voice(this); out = new Out(this); Gps.of(this).load(); Gps.of(this).page = this::ping; build(); String to = where(getIntent()); url = b != null && b.getString("url") != null ? b.getString("url") : to; web.loadUrl(url);
  }
  private String where(Intent i) {
    String o = i.getStringExtra("open"), g = i.getStringExtra("move"); if (g != null && g.length() < 200000) gift = g; if (o != null && o.matches("[0-9a-f]{8}\\.[A-Za-z0-9]{8}(/\\d{4})?")) return site + "#" + o;
    Uri u = i.getData(); return u == null || u.getEncodedFragment() == null || !u.toString().startsWith(HOME) ? site : site + "#" + u.getEncodedFragment();
  }
  private void build() {
    web = new WebView(this); busy = false; box.addView(web, 0, new FrameLayout.LayoutParams(-1, -1)); web.setBackgroundColor(getColor(R.color.bg)); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setTextZoom(100); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setGeolocationEnabled(false);
    web.addJavascriptInterface(new Bridge(), "Rb3275"); web.setWebViewClient(new Client()); web.setWebChromeClient(new Chrome());
  }
  @Override protected void onNewIntent(Intent i) {
    super.onNewIntent(i); setIntent(i); if (i.getBooleanExtra("ball", false)) { tell("ball", "1"); return; }
    String to = where(i); if (!gift.isEmpty()) tell("gift", "1"); if (!to.equals(site)) { if (web != null) web.loadUrl(to); else url = to; }   // 只有 # 後面不一樣，網頁自己會換
  }
  @Override protected void onStart() { super.onStart(); shown = true; if (web == null) { build(); web.loadUrl(url); } web.onResume(); Gps.of(this).update(); }
  @Override protected void onResume() { super.onResume(); Track.front(this); }
  @Override protected void onStop() { super.onStop(); shown = false; if (Track.me != null) Track.me.refresh(); Gps.of(this).update(); if (Track.me == null && web != null) web.onPause(); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); if (web != null) b.putString("url", web.getUrl()); }
  @Override protected void onDestroy() { voice.end(); Gps g = Gps.of(this); if (it == this) { it = null; g.page = null; g.asked = false; g.update(); } if (web != null) { box.removeAllViews(); web.destroy(); web = null; } super.onDestroy(); }
  // 先問網頁要不要退一層：開了哪幾層只有它知道。只靠 goBack()，還沒碰過畫面時系統會整個跳過、直接退出。
  // 網頁忙著載地圖時會晚一點才回答，要等它，不能當成「沒有上一頁」就縮到桌面。超過 5 秒沒回答又按一次，才直接出去
  @Override public void onBackPressed() {
    long n = SystemClock.elapsedRealtime(); if (web == null || (asked != 0 && n - asked > 5000)) { asked = 0; moveTaskToBack(true); return; } if (asked != 0) return; asked = n;
    web.evaluateJavascript("window.__back3275?(__back3275()?'done':'out'):'old'", r -> { if (asked != n) return; asked = 0; if (r.contains("done")) return; if (r.contains("old") && web != null && web.canGoBack()) web.goBack(); else moveTaskToBack(true); });
  }
  private long asked;   // 什麼時候問的，0 是沒有在等

  /* ---------- 跟網頁說 ---------- */
  void tell(String what, String json) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__rb3275&&__rb3275('" + what + "'," + json + ")", null); }); }
  private void ping(double[] f) {   // 每一點定位。網頁還在忙、或是在背景時就少說幾次，漏掉的它會自己回來拿
    long n = SystemClock.elapsedRealtime(); if (web == null || (busy && n - pinged < 20000) || (!shown && n - pinged < 4500)) return; busy = true; pinged = n; web.evaluateJavascript("window.__rb3275&&__rb3275('fix'," + Gps.json(f) + ")", r -> busy = false);
  }

  /* ---------- 網頁外殼 ---------- */
  private final class Client extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { String s = r.getUrl().toString(); if (s.startsWith(site) && !r.getUrl().getPath().endsWith(".apk")) return false; if (r.isForMainFrame()) go(s); return true; }   // 不是 3275 的網頁都到外面開
    @Override public void onPageFinished(WebView v, String u) { asked = 0; if (cover != null && !Boolean.TRUE.equals(cover.getTag())) { box.removeView(cover); cover = null; } if (cover != null) cover.setTag(null); }
    @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) sorry(); }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { Log.w("3275", "網頁被系統關掉"); if (v.getUrl() != null) url = v.getUrl(); box.removeView(v); v.destroy(); asked = 0; if (v == web) web = null; if (shown) { build(); web.loadUrl(url); } return true; }   // 記憶體不夠時會發生，記錄照跑，回來再打開
  }
  private void sorry() {   // 第一次打開沒有網路
    if (cover != null) box.removeView(cover); float d = getResources().getDisplayMetrics().density; int p = Math.round(28 * d); LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER); l.setPadding(p, p, p, p); l.setBackgroundColor(getColor(R.color.bg)); l.setClickable(true);
    TextView t = new TextView(this); t.setText("連不上網路"); t.setTextSize(26); t.setTextColor(getColor(R.color.ink)); t.setGravity(Gravity.CENTER); TextView s = new TextView(this); s.setText("第一次打開 3275 要有網路，之後沒訊號也能看行程。"); s.setTextSize(17); s.setTextColor(getColor(R.color.ink)); s.setGravity(Gravity.CENTER); s.setPadding(0, p / 2, 0, p);
    Button b = new Button(this); b.setText("再試一次"); b.setTextSize(19); b.setMinHeight(Math.round(58 * d)); b.setMinWidth(Math.round(200 * d)); b.setOnClickListener(v -> { if (web != null) { cover.setTag(null); web.loadUrl(url == null ? site : url); } });
    l.addView(t); l.addView(s); l.addView(b, new LinearLayout.LayoutParams(-2, -2)); l.setTag(true); cover = l; box.addView(l, new FrameLayout.LayoutParams(-1, -1));
  }
  private final class Chrome extends WebChromeClient {
    @Override public void onPermissionRequest(PermissionRequest r) { runOnUiThread(() -> { if (!site.startsWith(r.getOrigin().toString())) { r.deny(); return; } lens = r; if (can("cam")) answer("cam"); else ask("cam"); }); }
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
      if (picking != null) picking.onReceiveValue(null); picking = cb; String[] a = p.getAcceptTypes(); boolean any = a == null || a.length == 0 || a[0].isEmpty(); Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(any || a.length > 1 ? "*/*" : a[0]).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE); if (!any && a.length > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, a);
      try { startActivityForResult(Intent.createChooser(i, null), PICK); return true; } catch (RuntimeException e) { picking = null; return false; }
    }
    @Override public boolean onConsoleMessage(ConsoleMessage c) { Log.i("3275", c.messageLevel() + " " + c.message() + " " + c.sourceId() + ":" + c.lineNumber()); return true; }
  }
  private boolean go(String s) {   // 地圖、LINE、電話、其他網站
    try { Uri u = Uri.parse(s); String k = String.valueOf(u.getScheme()); if (!k.matches("https?|tel|mailto|sms|geo|line|discord")) return false; Intent i = new Intent(k.equals("tel") ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u);
      if (s.startsWith(HOME)) i.setSelector(new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com")).addCategory(Intent.CATEGORY_BROWSABLE));   // 下載新的安裝檔：交給瀏覽器，不要又開到自己
      if (s.startsWith("https://www.google.com/maps")) try { startActivity(new Intent(i).setPackage(MAPS)); return true; } catch (RuntimeException e) { /* 沒裝 Google 地圖，用瀏覽器開 */ } startActivity(i); return true; } catch (RuntimeException e) { return false; }
  }

  /* ---------- 權限 ---------- */
  private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
  boolean can(String k) {
    switch (k) { case "gps": return Gps.of(this).allowed(); case "note": return Build.VERSION.SDK_INT < 33 || has(Manifest.permission.POST_NOTIFICATIONS); case "mic": return has(Manifest.permission.RECORD_AUDIO); case "cam": return has(Manifest.permission.CAMERA); case "ball": return Settings.canDrawOverlays(this); case "loc": return Gps.of(this).enabled(); case "power": return getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()); case "link": return linked(); case "inst": return Update.allowed(this); default: return true; }
  }
  private boolean linked() {   // 點行程連結會不會直接開 3275
    if (Build.VERSION.SDK_INT < 31) return true;
    try { DomainVerificationUserState s = getSystemService(DomainVerificationManager.class).getDomainVerificationUserState(getPackageName()); Integer n = s == null ? null : s.getHostToStateMap().get("changfuchi.github.io"); return s != null && s.isLinkHandlingAllowed() && n != null && n != DomainVerificationUserState.DOMAIN_STATE_NONE; } catch (PackageManager.NameNotFoundException | RuntimeException e) { return false; }
  }
  private void ask(String k) {
    int code = java.util.Arrays.asList(KINDS).indexOf(k); Uri me = Uri.parse("package:" + getPackageName()); String s = null; if (code < 0) return;
    switch (k) {
      case "gps": requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, code); return;
      case "note": if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, code); else answer(k); return;
      case "mic": requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, code); return;
      case "cam": requestPermissions(new String[] { Manifest.permission.CAMERA }, code); return;
      case "ball": s = Settings.ACTION_MANAGE_OVERLAY_PERMISSION; break;
      case "loc": s = Settings.ACTION_LOCATION_SOURCE_SETTINGS; me = null; break;
      case "link": s = Build.VERSION.SDK_INT >= 31 ? Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS : Settings.ACTION_APPLICATION_DETAILS_SETTINGS; break;
      case "inst": s = Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES; break;
      default: s = Settings.ACTION_APPLICATION_DETAILS_SETTINGS;
    }
    try { startActivityForResult(new Intent(s, me), code); } catch (RuntimeException e) { answer(k); }
  }
  private void answer(String k) {
    boolean y = can(k); if (k.equals("cam") && lens != null) { PermissionRequest r = lens; lens = null; if (y) r.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE }); else r.deny(); return; }
    if (k.equals("mic") && lang != null) { String l = lang; lang = null; if (y) voice.listen(l); else voice.fail("not-allowed"); return; }
    if (k.equals("gps")) Gps.of(this).update(); tell("ask", "{\"kind\":\"" + k + "\",\"ok\":" + y + "}");
  }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { if (c >= 0 && c < KINDS.length) answer(KINDS[c]); }
  @Override protected void onActivityResult(int c, int r, Intent i) {
    if (c >= 0 && c < KINDS.length) { answer(KINDS[c]); return; } if (c != PICK || picking == null) return; Uri[] l = null;
    if (r == RESULT_OK && i != null) { ClipData d = i.getClipData(); if (d != null && d.getItemCount() > 0) { l = new Uri[d.getItemCount()]; for (int n = 0; n < l.length; n++) l[n] = d.getItemAt(n).getUri(); } else if (i.getData() != null) l = new Uri[] { i.getData() }; } picking.onReceiveValue(l); picking = null;
  }

  /* ---------- window.Rb3275：網頁叫得到的 ---------- */
  final class Bridge {
    private int v; Bridge() { try { v = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (PackageManager.NameNotFoundException e) { v = 0; } }
    private void ui(Runnable r) { runOnUiThread(() -> { try { r.run(); } catch (RuntimeException e) { Log.w("3275", "做不到", e); } }); }
    @JavascriptInterface public int v() { return v; }
    @JavascriptInterface public String state() {
      try {
        JSONObject o = new JSONObject().put("mode", Track.mode).put("live", Track.me != null).put("size", Track.scale(Main.this)).put("sdk", Build.VERSION.SDK_INT).put("tap", tap).put("upask", Track.prefs(Main.this).getBoolean("upask", false)); tap = false; for (String k : KINDS) o.put(k, can(k));
        int[] s = Track.spot(Main.this, getWindowManager()); float d = getResources().getDisplayMetrics().density, r = Track.side(Main.this) / 2f; return o.put("x", (s[0] + r) / d).put("y", (s[1] + r - s[4]) / d).toString();
      } catch (JSONException e) { return "{}"; }
    }
    @JavascriptInterface public String gift() { String g = gift; gift = ""; return g; }   // 從瀏覽器搬過來的行程
    @JavascriptInterface public void rec(String s) { if (s.equals("new")) Gps.of(Main.this).fresh(); ui(() -> { Track.set(Main.this, s.equals("off") ? 0 : s.equals("hold") ? 2 : 1); if (s.equals("off")) Gps.of(Main.this).fresh(); }); }
    @JavascriptInterface public void gps(boolean on) { ui(() -> { Gps g = Gps.of(Main.this); g.asked = on; g.update(); }); }
    @JavascriptInterface public String last() { double[] f = Gps.of(Main.this).last; return f == null ? "" : Gps.json(f); }
    @JavascriptInterface public String since(double t) { return Gps.of(Main.this).since(t); }
    @JavascriptInterface public void ask(String k) { ui(() -> Main.this.ask(k)); }
    @JavascriptInterface public void leave(String s) { ui(() -> { Track.leave(Main.this); if (!go(s)) { Track.front(Main.this); tell("left", "0"); } }); }
    @JavascriptInterface public void open(String s) { ui(() -> { if (!go(s)) tell("left", "0"); }); }
    @JavascriptInterface public void update(int code, boolean now) { ui(() -> { if (now && Track.mode != 0) return; Update.start(Main.this, site, code, now); }); }   // 安裝檔更新：網址寫死在這裡，網頁只能說是第幾版
    @JavascriptInterface public void size(double k) { Track.prefs(Main.this).edit().putFloat("size", (float) Math.max(.7, Math.min(1.5, k))).apply(); }
    @JavascriptInterface public void awake(boolean on) { ui(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
    @JavascriptInterface public void copy(String s) { ui(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("3275", s))); }
    @JavascriptInterface public int file(String name) { return out.open(name); }
    @JavascriptInterface public boolean add(int id, String part) { return out.add(id, part); }
    @JavascriptInterface public void save(int id) { ui(() -> out.save(id)); }
    @JavascriptInterface public void share(String ids, String text, String title) { ui(() -> out.share(ids, text, title)); }
    @JavascriptInterface public void say(String text, String id) { ui(() -> voice.say(text, id)); }
    @JavascriptInterface public void hush() { ui(() -> voice.hush()); }
    @JavascriptInterface public void listen(String l) { ui(() -> { if (can("mic")) voice.listen(l); else { lang = l; Main.this.ask("mic"); } }); }
    @JavascriptInterface public void enough() { ui(() -> voice.enough()); }
    @JavascriptInterface public void deaf() { ui(() -> voice.deaf()); }
  }
}
