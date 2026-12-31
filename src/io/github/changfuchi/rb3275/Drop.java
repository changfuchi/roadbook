package io.github.changfuchi.rb3275;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.HapticFeedbackConstants;
import android.view.View;

/** 拖小球的時候，下面出現的「收起來」。 */
final class Drop extends View {
  static final float W = 150, H = 108, MID = 40;   // MID：圈圈的中心離上面多遠
  boolean hot; private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private final float d;
  Drop(Context c) { super(c); d = getResources().getDisplayMetrics().density; }
  void set(boolean h) { if (h == hot) return; hot = h; if (h) performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY); invalidate(); }
  @Override protected void onDraw(Canvas c) {
    float o = getWidth() / 2f, y = MID * d, r = (hot ? 38 : 27) * d, k = 8.500f * d; p.setStyle(Paint.Style.FILL); p.setColor(0xFFFFFFFF); c.drawCircle(o, y, r, p); p.setColor(hot ? 0xFFE5392B : 0xF0101A33); c.drawCircle(o, y, r - 2.500f * d, p);
    if (!hot) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(4 * d); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(0xFFFFFFFF); c.drawLine(o - k, y - k, o + k, y + k, p); c.drawLine(o + k, y - k, o - k, y + k, p); p.setStyle(Paint.Style.FILL); }
    p.setColor(0xE6101A33); c.drawRoundRect(o - 36 * d, 82 * d, o + 36 * d, 106 * d, 12 * d, 12 * d, p); p.setColor(0xFFFFFFFF); p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextSize(14 * d); p.setTextAlign(Paint.Align.CENTER); c.drawText("收起來", o, 99 * d, p);
  }
}
