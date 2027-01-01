// 影片共用：好幾天接成一條路，還有把畫布錄成檔案。film.js（卡通地圖）和 reel.js（空拍）都用這一支
import { h, icon, toast } from '../util.js';
import * as R from '../rider.js';
import { awake, give, save } from '../more/full.js';
import { audio, tune } from '../more/sound.js';

const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

export function join(trip) {   // 好幾天接成一條路線
  const d = { date: trip.days[0].date, path: [], cum: [], ele: trip.days.every(x => x.ele) ? [] : null, stops: [], km: 0, from: [] };   // from：每天從第幾公里開始
  if (trip.days[0].when) d.when = km => { let at = 0, x = trip.days[0]; for (const y of trip.days) { x = y; if (km <= at + y.km) break; at += y.km; } return x.when(Math.min(km - at, x.km)); };   // 騎過的路：照當時的時間
  for (const x of trip.days) { const at = d.km; d.from.push(at); x.path.forEach((p, i) => { d.path.push(p); d.cum.push(at + x.cum[i]); d.ele?.push(x.ele[i]); }); for (const p of x.stops) d.stops.push({ ...p, km: p.km == null ? null : p.km + at }); d.km += x.km; }
  return d;
}

// 錄影機。begin()：真的開始錄了；lost()：錄不成或被中斷；ready()：錄好了，可以收掉畫面
export function recorder({ cv, stage, bar, note, acts, box, title, begin, ready, lost }) {
  const type = window.MediaRecorder && cv.captureStream ? TYPES.find(t => MediaRecorder.isTypeSupported(t)) : null; let rec = null, hush = null, free = null, url = null, quiet = false, went = false;
  const fail = msg => { note.textContent = msg; acts.replaceChildren(h('button.btn.big', { type: 'button', onclick: () => box().end() }, '關閉')); };
  const gone = () => { if (document.hidden && rec) { quiet = true; stop(); fail('切到別的畫面，錄影中斷了。關掉再錄一次'); } };
  function stop() { document.removeEventListener('visibilitychange', gone); free?.(); free = null; hush?.(); hush = null; if (rec?.state === 'recording') rec.stop(); lost?.(); }
  function done(blob) {
    const mp4 = /mp4/.test(type), file = new File([blob], `${title}.${mp4 ? 'mp4' : 'webm'}`, { type: blob.type }); url = URL.createObjectURL(blob); ready();
    stage.replaceChildren(h('video', { src: url, controls: true, playsInline: true, loop: true, autoplay: true })); bar.parentNode.remove(); note.textContent = mp4 ? `做好了，${(blob.size / 1048576).toFixed(0)} MB` : '做好了。這支手機只能存成 WebM，傳 LINE 時要用「檔案」傳';
    acts.replaceChildren(h('button.btn.big.solid', { type: 'button', onclick: () => give(file, title) }, icon('share', 20), '分享'), h('button.btn.big', { type: 'button', onclick: () => { save(file); toast('影片存到下載資料夾了'); } }, icon('file', 20), '存到手機'));
  }
  return { type, fail, stop, get on() { return rec?.state === 'recording'; }, end() { quiet = true; stop(); if (url) URL.revokeObjectURL(url); },
    start(len, music, rate = 6e6) {   // len：幾秒
      const c = audio(), dest = c.createMediaStreamDestination(), both = c.createGain(), parts = [], cut = cv.captureStream(30); both.connect(dest); both.connect(c.destination); cut.addTrack(dest.stream.getAudioTracks()[0]);
      rec = new MediaRecorder(cut, { mimeType: type, videoBitsPerSecond: rate, audioBitsPerSecond: 128000 }); rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => { rec = null; if (!quiet) done(new Blob(parts, { type: type.split(';')[0] })); }; rec.onerror = () => { quiet = true; stop(); fail('錄到一半出錯了，關掉再試一次'); };
      acts.replaceChildren(); free = awake(); document.addEventListener('visibilitychange', gone); const go = () => { if (went || box().over || !rec) return; went = true; hush = tune(both, len, R.tuned(), music); begin(); }; rec.onstart = go; rec.start(1000); setTimeout(go, 6000); note.textContent = '錄影中，螢幕不要關';
    } };
}
