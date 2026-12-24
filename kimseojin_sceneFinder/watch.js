// 쇼츠에서 영화 전체로 넘어가는 화면
const watchId = () => location.hash.startsWith('#watch-') ? location.hash.slice(7) : '';
let watch = null;
const canJump = async url => { const c = new AbortController(); try { const r = await fetch(url, { headers: { Range: 'bytes=0-1' }, signal: c.signal }); return r.status === 206 } catch { return true } finally { c.abort() } };
function openMovie(id, scene) { S.fromScene = scene || null; if (watchId() === id) { closeMovie(); drawWatch() } else location.hash = 'watch-' + id }
function closeMovie() { if (!watch) return; clearInterval(watch.tick); clearTimeout(watch.ask); watch.yt?.destroy(); const v = watch.video; if (v) { v.pause(); v.removeAttribute('src'); v.load() } watch = null; $('v-watch').innerHTML = '' }
// 영화 전체에서 이 장면이 어디쯤인지 보여주는 막대
const spot = s => { const D = film(s).duration || s.end; return `<span class="track" aria-hidden="true"><i style="left:${s.start / D * 100}%;width:${Math.max(1.5, (s.end - s.start) / D * 100)}%"></i></span>` };
async function drawWatch() { const id = watchId(), m = S.movies[id]; if (!id || watch?.id === id) return; if (!m) { $('v-watch').innerHTML = `<p class="wrap dim">${S.loaded ? '이 영화를 찾을 수 없어요.' : '불러오는 중이에요.'}</p>`; return }
  closeMovie(); const from = S.fromScene, list = S.scenes.filter(s => s.movieId === id && s.public), me = watch = { id }; S.fromScene = null;
  $('v-watch').innerHTML = `<div class="wrap"><button class="back" id="wback">${from ? '쇼츠로 돌아가기' : '영화 정보'}</button><h1>${esc(m.title)}</h1><div class="screen" id="screen"></div><p class="wcue" id="wcue"></p>
    <div class="marks" id="marks"><i id="whead"></i>${list.map(s => `<button data-at="${s.start}" style="left:${s.start / m.duration * 100}%;width:${(s.end - s.start) / m.duration * 100}%" aria-label="${esc(mmss(s.start) + ' ' + (hush(s) ? '결말 장면' : s.title))}"${from?.id === s.id ? ' class="from"' : ''}></button>`).join('')}</div>
    <p class="sm dim" id="wnow">표시된 구간이 쇼츠로 나온 장면이에요. 누르면 그 장면으로 가요.</p></div>`;
  $('wback').onclick = () => { if (from) { S.start = from.id; location.hash = 'shorts' } else location.hash = 'film-' + id };
  const box = $('screen'); let seek, time;
  try { const vid = ytId(m.url);
    if (vid) { const p = await ytPlayer(box, vid, { controls: 1, disablekb: 0 }); if (watch !== me) return p.destroy(); me.yt = p; seek = t => { p.seekTo(t, true); p.playVideo() }; time = () => p.getCurrentTime() || 0; p.playVideo() }
    else { const v = me.video = document.createElement('video'); v.controls = true; v.playsInline = true; v.src = safeUrl(S.live[id] || m.url); box.append(v); seek = async t => { if (!v.src.startsWith('blob:') && !(await canJump(v.src))) { // 구간 이동을 지원하지 않는 곳에서는 영화를 한 번 다 받은 뒤 이동한다
        toast('그 장면을 불러오는 중이에요.'); try { const b = await blobOf(safeUrl(m.url)); if (watch !== me) return; v.src = b; await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = no }) } catch { return toast('그 장면을 불러오지 못했어요.') } }
      if (watch === me) { v.currentTime = t; v.play().catch(() => {}) } }; time = () => v.currentTime; await v.play().catch(e => { if (e.name === 'NotAllowedError') { v.muted = true; return v.play().catch(() => {}) } if (e.name !== 'AbortError') throw e }); if (watch !== me) return } }
  catch (e) { if (watch === me) playTrouble({ movieId: id }, me.video, e); return }
  me.seek = seek; $('marks').onclick = e => { const b = e.target.closest('[data-at]'); if (b) { seek(+b.dataset.at); $('resume')?.remove() } };
  let last = ''; me.tick = setInterval(() => { const t = time(); $('whead').style.left = Math.min(100, t / m.duration * 100) + '%'; const c = S.subs_on && (S.subs[id] || []).find(c => t >= c.s && t < c.e)?.t || ''; if (c !== last) $('wcue').textContent = last = c }, 200);
  if (from && from.start > 1) { box.insertAdjacentHTML('beforeend', `<div class="resume" id="resume" role="alertdialog" aria-label="이어 보기"><p>쇼츠에서 본 ${mmss(from.start)}부터 이어서 볼까요?</p><button class="btn" id="ryes">예</button><button class="btn q" id="rno">아니오</button><i></i></div>`);
    const close = () => { clearTimeout(me.ask); $('resume')?.remove() }; $('ryes').onclick = () => { close(); seek(from.start) }; $('rno').onclick = close; me.ask = setTimeout(close, 5000) } }
