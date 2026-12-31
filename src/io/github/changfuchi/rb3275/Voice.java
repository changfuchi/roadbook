package io.github.changfuchi.rb3275;

import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.ArrayList;
import java.util.Locale;
import org.json.JSONObject;

/** 說話和聽寫。瀏覽器的這兩樣在安裝版裡面沒有，換成手機自己的。 */
final class Voice {
  private final Main m; private final AudioManager am; private final ArrayList<String[]> wait = new ArrayList<>();
  private TextToSpeech tts; private boolean ok; private int going; private AudioFocusRequest focus; private SpeechRecognizer ear;
  Voice(Main m) { this.m = m; am = (AudioManager) m.getSystemService(Context.AUDIO_SERVICE); }

  /* ---------- 說 ---------- */
  void say(String text, String id) {
    if (ok) { speak(text, id); return; } if (wait.size() < 4) wait.add(new String[] { text, id });
    if (tts == null) tts = new TextToSpeech(m.getApplicationContext(), s -> m.runOnUiThread(() -> ready(s == TextToSpeech.SUCCESS)));
  }
  private void ready(boolean y) {
    if (!y || tts == null) { wait.clear(); return; }   // 這支手機沒有語音
    AudioAttributes a = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    tts.setAudioAttributes(a); if (tts.setLanguage(Locale.TAIWAN) < 0) tts.setLanguage(Locale.CHINESE); focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(a).build();   // 說話時音樂先變小聲
    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
      @Override public void onStart(String id) { }
      @Override public void onDone(String id) { end(id); }
      @Override public void onError(String id) { end(id); }
      @Override public void onStop(String id, boolean cut) { end(id); }
    });
    ok = true; for (String[] w : wait) speak(w[0], w[1]); wait.clear();
  }
  private void speak(String text, String id) { going++; am.requestAudioFocus(focus); tts.speak(text, TextToSpeech.QUEUE_ADD, null, id); }
  private void end(String id) { m.runOnUiThread(() -> { if (--going <= 0) { going = 0; am.abandonAudioFocusRequest(focus); } m.tell("said", JSONObject.quote(id)); }); }
  void hush() { wait.clear(); if (ok) tts.stop(); }

  /* ---------- 聽 ---------- */
  void listen(String lang) {
    deaf(); if (!SpeechRecognizer.isRecognitionAvailable(m)) { fail("service-not-allowed"); return; } final SpeechRecognizer r = ear = SpeechRecognizer.createSpeechRecognizer(m);
    r.setRecognitionListener(new RecognitionListener() {
      @Override public void onReadyForSpeech(Bundle b) { if (r == ear) m.tell("ear", "{\"on\":1}"); }
      @Override public void onPartialResults(Bundle b) { heard(b, 0); }
      @Override public void onResults(Bundle b) { heard(b, 1); }
      @Override public void onError(int e) {
        if (r != ear) return; deaf(); fail(e == SpeechRecognizer.ERROR_AUDIO ? "audio-capture" : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed" : e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || e == SpeechRecognizer.ERROR_NO_MATCH ? "no-speech" : e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || e == SpeechRecognizer.ERROR_SERVER || e == 11 ? "network" : e == 12 || e == 13 ? "language-not-supported" : "aborted");
      }
      private void heard(Bundle b, int done) {
        if (r != ear) return; ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION); if (done == 1) deaf(); m.tell("ear", "{\"text\":" + JSONObject.quote(l == null || l.isEmpty() ? "" : l.get(0)) + ",\"done\":" + done + "}");
      }
      @Override public void onBeginningOfSpeech() { }
      @Override public void onRmsChanged(float v) { }
      @Override public void onBufferReceived(byte[] b) { }
      @Override public void onEndOfSpeech() { }
      @Override public void onEvent(int t, Bundle b) { }
    });
    r.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1));
  }
  void fail(String why) { m.tell("ear", "{\"err\":\"" + why + "\"}"); }
  void enough() { if (ear != null) ear.stopListening(); }
  void deaf() { if (ear != null) { ear.destroy(); ear = null; } }
  void end() { deaf(); if (tts != null) { tts.shutdown(); tts = null; ok = false; } }
}
