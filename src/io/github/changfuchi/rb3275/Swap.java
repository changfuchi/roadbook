package io.github.changfuchi.rb3275;

import android.app.job.JobParameters;
import android.app.job.JobService;
import java.io.IOException;

/** 新的安裝檔放好之後，等沒人在用、也沒在記錄時換上去。還在用就一小時後再看。 */
public final class Swap extends JobService {
  @Override public boolean onStartJob(JobParameters j) {
    if (Main.shown || Track.me != null || Track.prefs(this).getInt("mode", 0) != 0) Update.later(this, Update.HOUR); else try { Update.swap(this, false); } catch (IOException | RuntimeException e) { Update.failed(this, String.valueOf(e)); }
    return false;
  }
  @Override public boolean onStopJob(JobParameters j) { return false; }
}
