package io.github.changfuchi.rb3275;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.provider.Settings;
import android.util.Log;

/** 安裝的結果，還有換成新版之後的第一件事：使用者自己按更新的，幫他把 3275 打開回來。 */
public final class Done extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    SharedPreferences p = Track.prefs(c);
    if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) {
      boolean back = System.currentTimeMillis() - p.getLong("upnow", 0) < 180000; p.edit().remove("upid").remove("upcode").remove("upnow").remove("upask").apply();
      if (back && Settings.canDrawOverlays(c)) try { c.startActivity(new Intent(c, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (RuntimeException e) { Log.w("3275", "開不回來", e); } return;
    }
    int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE); Main m = Main.it;
    if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) {   // 這支手機每次都要使用者按一下：3275 開著就直接問，沒開就等下次打開再提醒
      p.edit().putBoolean("upask", true).apply(); Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT); if (m != null && Main.shown && ask != null) try { m.startActivity(ask); } catch (RuntimeException e) { Update.failed(c, String.valueOf(e)); }
    } else if (s != PackageInstaller.STATUS_SUCCESS) Update.failed(c, s + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
  }
}
