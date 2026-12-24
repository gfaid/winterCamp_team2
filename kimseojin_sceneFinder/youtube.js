// 유튜브 영상은 파일을 받지 않고 공식 플레이어로 해당 구간만 재생한다
const ytId = u => { try { const x = new URL(u), h = x.hostname.replace(/^(www|m)\./, ''); const id = h === 'youtu.be' ? x.pathname.slice(1, 12) : h === 'youtube.com' ? x.searchParams.get('v') || x.pathname.match(/^\/(?:shorts|embed)\/([\w-]{11})/)?.[1] : ''; return /^[\w-]{11}$/.test(id || '') ? id : '' } catch { return '' } };
let ytReady; const ytApi = () => ytReady ??= new Promise((ok, no) => { window.onYouTubeIframeAPIReady = () => ok(window.YT); const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytReady = null; no({ message: '유튜브에 연결하지 못했어요. 인터넷을 확인해주세요.' }) }; document.head.append(s) });
const ytErr = c => ({ message: c === 101 || c === 150 || c === 153 ? '이 영상은 유튜브 밖에서 재생할 수 없게 막혀 있어요.' : '유튜브 영상을 열지 못했어요. 비공개이거나 지워졌을 수 있어요.' });
async function ytPlayer(box, vid, vars = {}) { const YT = await ytApi(), d = document.createElement('div'); box.append(d);
  return new Promise((ok, no) => { const p = new YT.Player(d, { width: '100%', height: '100%', videoId: vid, playerVars: { controls: 0, playsinline: 1, rel: 0, disablekb: 1, origin: location.origin, ...vars }, events: { onReady: () => ok(p), onError: e => no(ytErr(e.data)) } }) }) }
// 등록할 때 재생 가능한지와 길이를 확인한다
async function ytProbe(vid) { const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;bottom:0;width:200px;height:200px;opacity:.01;pointer-events:none'; document.body.append(box); let p;
  try { p = await ytPlayer(box, vid); p.mute(); p.playVideo(); for (let i = 0; i < 40 && !(p.getDuration() > 0); i++) await new Promise(r => setTimeout(r, 250)); const duration = p.getDuration(); if (!(duration > 0)) throw { message: '영상 길이를 확인하지 못했어요. 다시 눌러주세요.' }; return { duration } } finally { p?.destroy(); box.remove() } }
// 쇼츠 화면이 <video>처럼 다룰 수 있게 맞춘 재생기
class YtMedia { constructor(el, vid) { this.box = el.querySelector('.yt'); this.vid = vid; this.dataset = {}; this.paused = true; this._m = true; this.run = 0 }
  async open(s) { const run = ++this.run; this.dataset.base = s.start; this.dataset.len = s.end - s.start; const p = await ytPlayer(this.box, this.vid, { start: Math.floor(s.start), mute: 1 }); if (run !== this.run) { p.destroy(); throw { name: 'AbortError' } } this.p = p; this.muted = this._m; p.seekTo(s.start, true); this.tick = setInterval(() => { if (!this.p || this.paused) return; if (this.currentTime > s.start + .1) this.box.classList.add('on'); this.ontimeupdate?.() }, 150) }
  get currentTime() { return this.p?.getCurrentTime() ?? 0 } set currentTime(t) { this.p?.seekTo(+t, true) }
  get muted() { return this._m } set muted(m) { this._m = m; if (this.p) m ? this.p.mute() : this.p.unMute() }
  async play() { this.paused = false; this.p?.playVideo() } pause() { this.paused = true; this.p?.pauseVideo() }
  removeAttribute() { this.run++; this.box.classList.remove('on'); clearInterval(this.tick); this.p?.destroy(); this.p = null } load() {} }
const mediaOf = (el, s) => { const vid = ytId(film(s).url); return vid ? el._yt ??= new YtMedia(el, vid) : el.querySelector('video') };
