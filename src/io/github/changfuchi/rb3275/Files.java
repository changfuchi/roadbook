package io.github.changfuchi.rb3275;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.util.List;

/** 分享圖片、影片時，讓 LINE 這類 APP 讀得到那一個檔案。只能讀分享用的暫存資料夾。 */
public final class Files extends ContentProvider {
  static Uri uri(File f) { return new Uri.Builder().scheme("content").authority("io.github.changfuchi.rb3275.files").appendPath(f.getParentFile().getName()).appendPath(f.getName()).build(); }
  private File file(Uri u) throws FileNotFoundException {
    List<String> p = u.getPathSegments(); if (p.size() != 2) throw new FileNotFoundException();
    try { File d = new File(getContext().getCacheDir(), "out").getCanonicalFile(), f = new File(new File(d, p.get(0)), p.get(1)).getCanonicalFile(); if (f.isFile() && f.getPath().startsWith(d.getPath() + "/")) return f; } catch (IOException e) { /* 下面一起處理 */ }
    throw new FileNotFoundException();
  }
  @Override public boolean onCreate() { return true; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { if (!"r".equals(mode)) throw new FileNotFoundException(); return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY); }
  @Override public Cursor query(Uri u, String[] want, String s, String[] a, String o) {
    MatrixCursor c = new MatrixCursor(new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }); try { File f = file(u); c.addRow(new Object[] { f.getName(), f.length() }); } catch (FileNotFoundException e) { /* 空的 */ } return c;
  }
  @Override public String getType(Uri u) { String n = u.getLastPathSegment(), t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(n.substring(n.lastIndexOf('.') + 1).toLowerCase()); return t == null ? "application/octet-stream" : t; }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
