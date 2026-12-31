package io.github.changfuchi.rb3275;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;

/** 從網頁拿檔案出來：一段一段收進暫存，再存到「下載」或分享給別的 APP。 */
final class Out {
  private final Main m; private final File dir; private final HashMap<Integer, File> files = new HashMap<>(); private int n;
  Out(Main m) {
    this.m = m; dir = new File(m.getCacheDir(), "out"); File[] l = dir.listFiles(); long old = System.currentTimeMillis() - 86400000L;
    if (l != null) for (File d : l) if (d.lastModified() < old) { File[] in = d.listFiles(); if (in != null) for (File f : in) f.delete(); d.delete(); }   // 昨天以前分享過的暫存檔
  }
  synchronized int open(String name) {
    File d = new File(dir, Long.toString(System.currentTimeMillis(), 36) + ++n); d.mkdirs(); String s = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim(); if (s.length() > 90) s = s.substring(s.length() - 90); File f = new File(d, s.isEmpty() || s.startsWith(".") ? "3275" + s : s);
    try { new FileOutputStream(f).close(); } catch (IOException e) { return 0; } files.put(n, f); return n;
  }
  synchronized boolean add(int id, String part) { File f = files.get(id); if (f == null) return false; try (FileOutputStream o = new FileOutputStream(f, true)) { o.write(Base64.decode(part, Base64.DEFAULT)); return true; } catch (IOException | IllegalArgumentException e) { return false; } }
  static String type(File f) { String s = f.getName(), t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(s.substring(s.lastIndexOf('.') + 1).toLowerCase()); return t == null ? "application/octet-stream" : t; }

  void save(int id) {
    final File f; synchronized (this) { f = files.remove(id); } if (f == null) { m.tell("saved", "0"); return; }
    new Thread(() -> {
      ContentResolver r = m.getContentResolver(); Uri u = null; boolean ok = false; ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, f.getName()); v.put(MediaStore.MediaColumns.MIME_TYPE, type(f)); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
      try {
        u = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (u != null) try (InputStream i = new FileInputStream(f); OutputStream o = r.openOutputStream(u)) { byte[] b = new byte[65536]; for (int k; (k = i.read(b)) > 0;) o.write(b, 0, k); }
        if (u != null) { v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); r.update(u, v, null, null); ok = true; }
      } catch (IOException | RuntimeException e) { if (u != null) try { r.delete(u, null, null); } catch (RuntimeException x) { /* 算了 */ } }
      f.delete(); f.getParentFile().delete(); m.tell("saved", ok ? "1" : "0");
    }).start();
  }
  void share(String ids, String text, String title) {
    ArrayList<Uri> l = new ArrayList<>(); String type = null; for (String s : ids.split(",")) { File f; synchronized (this) { f = s.isEmpty() ? null : files.remove(Integer.parseInt(s)); } if (f == null) continue; l.add(Files.uri(f)); String t = type(f); type = type == null || type.equals(t) ? t : type.split("/")[0].equals(t.split("/")[0]) ? t.split("/")[0] + "/*" : "*/*"; }
    Intent i = new Intent(l.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND).setType(type == null ? "text/plain" : type); if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text); if (!title.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, title);
    if (!l.isEmpty()) { if (l.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, l); else i.putExtra(Intent.EXTRA_STREAM, l.get(0)); ClipData c = ClipData.newRawUri("3275", l.get(0)); for (Uri u : l.subList(1, l.size())) c.addItem(new ClipData.Item(u)); i.setClipData(c); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); }
    m.startActivity(Intent.createChooser(i, null));
  }
}
