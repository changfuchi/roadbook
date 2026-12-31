package io.github.changfuchi.rb3275;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import java.util.Collections;

/** 小球：最外圈是紅色的錄影圈，中間是時速。可以拖，放手會靠邊；點一下回到 3275。 */
final class Ball extends View {
  interface Hand { void grab(); void drag(float dx, float dy); void drop(); void tap(); }
  static final float SIZE = 78;   // 連影子一起，dp
  private static final int RED = 0xFFF0281C, NAVY = 0xFF101A33, AMBER = 0xFFFFC93C, INK = 0xFF22303D, PALE = 0xFFC6D3EE;
  private static Typeface num;

  private final Hand hand; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private final float d; private final int slop;
  private int mode = -1; private String n = "–"; private boolean lost, beat, down, moving; private float x0, y0;

  Ball(Context c, Hand h, float k) { super(c); hand = h; d = getResources().getDisplayMetrics().density * k * SIZE / 84; slop = ViewConfiguration.get(c).getScaledTouchSlop(); if (num == null) num = font(c); setContentDescription("3275 小球，點一下回到 3275"); }
  @Override protected void onLayout(boolean x, int l, int t, int r, int b) { setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, 0, r - l, b - t))); }   // 靠在螢幕邊也拖得動，不會變成「上一頁」
  private static Typeface font(Context c) {
    try { Typeface t = new Typeface.Builder(c.getAssets(), "Fredoka.ttf").setFontVariationSettings("'wght' 600, 'wdth' 88").build(); if (t != null) return t; } catch (RuntimeException e) { /* 用手機的字 */ }
    return Typeface.create("sans-serif-condensed", Typeface.BOLD);
  }
  void set(int m, String s, boolean l, boolean b) { if (m == mode && s.equals(n) && l == lost && b == beat) return; mode = m; n = s; lost = l; beat = b; invalidate(); }

  private void text(Canvas c, String s, float x, float y, float px, int ink, Typeface f, float room) {   // y 是字的正中間
    p.setTypeface(f); p.setTextAlign(Paint.Align.CENTER); p.setTextSize(px * d); float w = p.measureText(s); if (w > room * d) p.setTextSize(px * d * room * d / w); Paint.FontMetrics m = p.getFontMetrics(); p.setColor(ink); c.drawText(s, x, y - (m.ascent + m.descent) / 2, p);
  }
  private void disc(Canvas c, float o, float y, float r, int ink) { p.setColor(ink); c.drawCircle(o, y, r, p); }
  @Override protected void onDraw(Canvas c) {
    float o = getWidth() / 2f, r = o - 5 * d; if (down) c.scale(.94f, .94f, o, o); p.setStyle(Paint.Style.FILL);
    disc(c, o, o + 1.8f * d, r + 1.8f * d, 0x30000000); if (mode == 1 && beat) disc(c, o, o, r + 4 * d, 0x55F0281C);   // 影子、錄影時一明一暗的光
    disc(c, o, o, r, mode == 1 ? RED : mode == 2 ? AMBER : 0xFFFFFFFF); disc(c, o, o, r - 6.200f * d, mode == 0 ? INK : 0xFFFFFFFF); disc(c, o, o, r - 7.800f * d, NAVY);
    if (mode == 2) { p.setColor(AMBER); for (int k = -1; k <= 1; k += 2) c.drawRoundRect(o + k * 6 * d - 3.200f * d, o - 15 * d, o + k * 6 * d + 3.200f * d, o + 4 * d, 1.800f * d, 1.800f * d, p); text(c, "暫停中", o, o + 14.500f * d, 11.500f, 0xFFFFFFFF, Typeface.DEFAULT_BOLD, 40); return; }
    if (mode == 1) { if (beat) disc(c, o - 11 * d, o - 18.200f * d, 3.300f * d, RED); text(c, "REC", o + 3.500f * d, o - 18.200f * d, 10, 0xFFFF7A70, num, 30); }
    text(c, n, o, mode == 1 ? o + .5f * d : o - 2.500f * d, 32, 0xFFFFFFFF, num, 50);
    if (lost) text(c, "找定位", o, o + 18.200f * d, 9.800f, AMBER, Typeface.DEFAULT_BOLD, 34); else text(c, "km/h", o, o + 18.200f * d, 11, PALE, num, 34);
  }
  @Override public boolean onTouchEvent(MotionEvent e) {
    switch (e.getActionMasked()) {
      case MotionEvent.ACTION_DOWN: down = true; moving = false; x0 = e.getRawX(); y0 = e.getRawY(); hand.grab(); invalidate(); return true;
      case MotionEvent.ACTION_MOVE: float dx = e.getRawX() - x0, dy = e.getRawY() - y0; if (!moving && Math.hypot(dx, dy) > slop) { moving = true; performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY); } if (moving) hand.drag(dx, dy); return true;
      case MotionEvent.ACTION_UP: down = false; invalidate(); if (moving) hand.drop(); else { performClick(); hand.tap(); } return true;
      case MotionEvent.ACTION_CANCEL: down = false; invalidate(); if (moving) hand.drop(); return true;
      default: return true;
    }
  }
  @Override public boolean performClick() { return super.performClick(); }
}
