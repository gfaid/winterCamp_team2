// 공통 상태, 검색, 쇼츠 피드, AI 질문
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const S = { movies: {}, scenes: [], subs: {}, recall: [], me: { likes: {}, saved: {}, seen: {} }, db: null, assets: null, sample: null, uid: null,
  hits: null, why: {}, feed: null, mute: true, guard: true, subs_on: true, fill: false, loaded: false, live: {} };
// 자료는 data.json에서 읽고, AI만 Gemini에 물어본다
const cap = n => n === 'db' ? Promise.resolve(fileDb) : n === 'user' ? Promise.resolve({ id: async () => 'me' })  : n === 'sample' ? Promise.resolve(getKey() ? gemini : null) : Promise.resolve(null);
let toastT; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 4200) }
const AIERR = { not_granted: 'AI 사용이 허용되지 않았어요. 새로고침한 뒤 허용하면 쓸 수 있어요.', rate_limited: 'AI 사용 한도에 닿았어요. 잠시 뒤에 다시 해주세요.', sampling_disabled: '이 계정에서는 AI 기능을 쓸 수 없어요.', session_expired: 'Claude에 다시 로그인해주세요.', images_unavailable: '이 화면에서는 AI가 영상을 볼 수 없어요. Claude 앱이나 웹에서 열어주세요.', refused: 'AI가 이 요청에는 답하지 않았어요.' };
const aiErr = e => e?.local ? e.message : AIERR[e?.code] || 'AI 응답을 받지 못했어요. 다시 눌러주세요.';
const safeUrl = u => /^(films\/|clips\/|thumbs\/|\/_blob\/|blob:|https:\/\/|data:image\/)/.test(u || '') ? u : '';

/* ---------- 데이터 ---------- */
const film = s => S.movies[s.movieId] || { title: '' };
const shown = () => S.scenes.filter(s => s.public && film(s).public && film(s).licenseKind !== 'none');
const norm = w => String(w).replace(/["“”'‘’\s?!.,]/g, '').toLowerCase();
// 키워드 점수 = 장면에서의 중요도 x 다른 영화에 드문 정도
function scoreKeywords(movieId) {
  const where = {}; for (const s of S.scenes) for (const k of s.keywords || []) (where[norm(k.w)] ??= new Set).add(s.movieId);
  const n = Math.max(1, new Set(S.scenes.map(s => s.movieId)).size), m = {};
  for (const s of shown()) if (!movieId || s.movieId === movieId) for (const k of s.keywords || []) {
    const id = norm(k.w), idf = Math.log((n + 1) / where[id].size) + .3, x = m[id] ??= { w: k.w, score: 0, ids: [], type: k.type, movieId: s.movieId };
    x.score = Math.max(x.score, (k.imp || 1) * idf) + (x.ids.length ? .4 : 0); x.ids.push(s.id) }
  for (const r of S.recall) if (m[norm(r.word)]) m[norm(r.word)].score += .5;
  return Object.values(m).sort((a, b) => b.score - a.score) }
// 한 글자 검색("용")은 낱말 단위로만 맞춰서 "조용한"에 걸리지 않게 한다
const JOSA = '(?:이|가|을|를|은|는|의|과|와|도|만|로|으로|에|에게|한테|이다|이야|이에요|예요|입니다|들|들이|들을|들은)?';
const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function has(text, q) { const w = norm(q); if (!w) return false; if (w.length > 1) return norm(text).includes(w); return new RegExp('(?:^|[^가-힣a-z0-9])' + reEsc(w) + JOSA + '(?![가-힣a-z0-9])', 'i').test(String(text)) }
const same = (a, q) => norm(a) === norm(q);
function textHits(q) {
  const parts = q.split(/\s+/).filter(x => norm(x).length > 1);
  return shown().map(s => { let p = 0, why = ''; const add = (n, t) => { p += n; why ||= t };
    for (const k of s.keywords || []) { const t = '키워드 ' + k.w, alt = k.alt || [];
      if (same(k.w, q)) add(14, t); else if (has(k.w, q)) add(10, t); else if (alt.some(a => same(a, q))) add(9, t); else if (alt.some(a => has(a, q))) add(5, t); else if (parts.length > 1 && parts.some(x => has(k.w, x) || alt.some(a => same(a, x)))) add(4, t) }
    const line = (s.cues || []).find(c => has(c.t, q)); if (line) add(6, '대사 "' + line.t + '"');
    if (has(film(s).title + ' ' + (film(s).original || ''), q)) add(5, '영화 제목');
    if ([s.emotion, s.situation].some(x => same(x || '', q))) add(5, s.emotion + ', ' + s.situation);
    if (has(s.title + ' ' + s.desc + ' ' + s.context, q)) add(3, '장면 설명');
    const r = S.recall.find(r => r.sceneId === s.id && has(r.word, q)); if (r) add(4, '사람들이 떠올린 단어 ' + r.word);
    return { s, p, why } }).filter(x => x.p).sort((a, b) => b.p - a.p) }

/* ---------- 홈 ---------- */
const mmss = t => Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0');
const dur = s => mmss(s.end - s.start);
const filmId = () => location.hash.startsWith('#film-') ? location.hash.slice(6) : '';
const hush = s => s.spoiler > 1 && S.guard && !S.me.seen[s.movieId];
const isYt = u => /^https:\/\/i\.ytimg\.com\//.test(u || '');
// 유튜브 영상은 장면 사진을 구할 수 없어서, 겹치는 사진 대신 단어 표지를 그린다
const pic = s => isYt(s.thumb) ? `<span class="cover" style="--h:${(s.n * 67) % 360}">${esc(hush(s) ? '결말 장면' : s.keywords?.[0]?.w || s.title)}</span>` : `<img loading="lazy" src="${esc(safeUrl(s.thumb))}" alt="">`;
function card(s, inFilm) { return `<button class="card" data-play="${esc(s.id)}"><span class="im">${pic(s)}${s.spoiler > 1 ? '<i>스포일러</i>' : ''}<b>${dur(s)}</b></span><strong>${esc(hush(s) ? s.context : isYt(s.thumb) ? s.title : s.keywords?.[0]?.w || s.title)}</strong><span class="sm">${esc(hush(s) ? '결말과 관련된 장면이에요' : s.context)}</span><span class="sm dim">${inFilm ? `영화 ${mmss(s.start)} 지점, ${esc(s.emotion)}` : `${esc(film(s).title)}, ${esc(s.emotion)}`}</span>${S.why[s.id] ? `<span class="sm why">${esc(S.why[s.id])}</span>` : ''}</button>` }
function opts(id, label, arr) { const e = $(id), v = e.value; e.innerHTML = `<option value="">${label}</option>` + arr.map(([a, b]) => `<option value="${esc(a)}">${esc(b)}</option>`).join(''); e.value = arr.some(x => x[0] === v) ? v : '' }
function drawHome() {
  const all = shown(), top = []; const by = {}; for (const k of scoreKeywords()) { if (k.ids.every(i => hush(S.scenes.find(s => s.id === i)))) continue; if ((by[k.movieId] = (by[k.movieId] || 0) + 1) <= 5) top.push(k) }
  const max = top[0]?.score || 1; $('wall').innerHTML = top.slice(0, 11).map(k => `<button data-kw="${esc(k.w)}" data-th="${esc(k.ids[0])}" style="font-size:${Math.round(18 + 22 * (k.score / max) ** 2)}px">${esc(k.w)}</button>`).join('');
  const u = f => [...new Set(all.map(f).filter(Boolean))].sort().map(x => [x, x]);
  opts('f-emo', '모든 감정', u(s => s.emotion)); opts('f-sit', '모든 상황', u(s => s.situation)); opts('f-film', '모든 영화', [...new Set(all.map(s => s.movieId))].map(m => [m, S.movies[m].title]));
  drawCards() }
function current() { let l = S.hits ? S.hits.map(id => S.scenes.find(s => s.id === id)).filter(s => s && shown().includes(s)) : shown();
  const e = $('f-emo').value, t = $('f-sit').value, m = $('f-film').value; return l.filter(s => (!e || s.emotion === e) && (!t || s.situation === t) && (!m || s.movieId === m)) }
function drawCards() { const l = current(); $('cards').innerHTML = l.map(s => card(s)).join(''); $('clear').hidden = !S.hits;
  if (!l.length && !S.hits || !l.length && !$('rnote').textContent) $('rnote').textContent = !S.loaded ? '장면을 불러오는 중이에요.' : S.hits ? '맞는 장면이 없어요.' : '공개된 장면이 아직 없어요. '; else if (!S.hits) $('rnote').textContent = '' }
function setHits(q, list, note, stay) { S.hits = list.map(x => x.s.id); S.why = Object.fromEntries(list.map(x => [x.s.id, x.why])); $('rtitle').textContent = q; $('rnote').textContent = note || ''; drawCards(); if (!stay) $('results').scrollIntoView({ behavior: 'smooth' }) }
// 키워드, 영화 제목, 감정에 있는 말이면 바로 찾고, 없는 말이면 AI가 뜻이 비슷한 키워드를 찾는다
const isKeyword = q => shown().some(s => (s.keywords || []).some(k => same(k.w, q) || has(k.w, q)) || [film(s).title, film(s).original, s.emotion, s.situation].some(x => same(x || '', q)));
let aiTurn = 0;
async function aiFind(q, pressed) { const direct = textHits(q), b = $('aifind'), run = ++aiTurn, now = () => run === aiTurn && $('rtitle').textContent === q, count = n => n + '개 장면을 찾았어요.';
  if (window.aiReady && !aiReady()) { setHits(q, direct, (direct.length ? count(direct.length) + ' ' : '이 단어는 키워드에 없어요. ') + 'AI를 연결하면 뜻이 비슷한 장면까지 찾아요. ');
    const c = document.createElement('button'); c.className = 'pill'; c.textContent = 'AI 연결'; c.onclick = () => needKey(() => aiFind(q)); $('rnote').append(c); if (pressed) c.click(); return }
  b.disabled = true; b.textContent = '찾는 중'; setHits(q, direct, 'AI가 뜻이 비슷한 키워드를 찾고 있어요.');
  try { const words = await askWords(q); if (!now()) return; const seen = new Set(direct.filter(x => x.p > 3).map(x => x.s.id)), found = [];
    for (const w of words) for (const s of shown()) if (!seen.has(s.id) && s.keywords.some(k => same(k.w, w))) { seen.add(s.id); found.push({ s, why: '뜻이 비슷한 키워드 ' + w }) }
    const all = [...direct.filter(x => x.p > 3), ...found, ...direct.filter(x => !seen.has(x.s.id))];
    setHits(q, all, found.length ? `AI가 뜻이 비슷한 장면 ${found.length}개를 찾았어요.` + (all.length > found.length ? ` 모두 ${all.length}개예요.` : '') : all.length ? count(all.length) : '뜻이 비슷한 키워드가 아직 없어요.', true) }
  catch (e) { if (now()) $('rnote').textContent = (direct.length ? count(direct.length) + ' ' : '') + 'AI 검색은 하지 못했어요. ' + aiErr(e) }
  finally { if (run === aiTurn) { b.disabled = false; b.textContent = 'AI로 찾기' } } }
$('find').onsubmit = e => { e.preventDefault(); const q = $('q').value.trim(); if (!q) return $('q').focus(); if (!isKeyword(q)) return aiFind(q); const h = textHits(q); setHits(q, h, count1(h)) };
const count1 = h => h.length ? h.length + '개 장면을 찾았어요.' : '';
$('aifind').onclick = () => { const q = $('q').value.trim(); if (!q) { $('q').focus(); return toast('떠오르는 단어를 적어주세요.') } aiFind(q, true) };
$('clear').onclick = () => { S.hits = null; S.why = {}; $('q').value = ''; $('rtitle').textContent = '모든 장면'; drawCards() };
for (const i of ['f-emo', 'f-sit', 'f-film']) $(i).onchange = drawCards;
$('wall').addEventListener('pointerover', e => { const b = e.target.closest('[data-th]'); if (b) $('heroimg').src = safeUrl(S.scenes.find(s => s.id === b.dataset.th)?.thumb) });
const indexText = () => shown().slice(0, 300).map(s => `[${s.id}] ${film(s).title} | ${s.title} | ${s.desc} | 감정:${s.emotion} 상황:${s.situation} | 키워드:${(s.keywords || []).map(k => k.w).join(', ')} | 대사:${(s.cues || []).map(c => c.t).join(' / ').slice(0, 220)}`).join('\n');
/* ---------- 영화 ---------- */
const filmShorts = id => shown().filter(s => s.movieId === id);
// 안 본 영화에서는 결말 장면에서만 나온 단어를 숨긴다
const safeWords = id => scoreKeywords(id).filter(k => k.ids.some(i => !hush(S.scenes.find(s => s.id === i))));
const filmMeta = m => esc([m.year, m.genre].filter(Boolean).join(', '));
function drawFilms() { const id = filmId(), m = S.movies[id], ok = m && m.public && m.licenseKind !== 'none';
  $('filmhome').hidden = !!id; $('filmpage').hidden = !id;
  if (!id) return $('filmlist').innerHTML = Object.entries(S.movies).filter(([, m]) => m.public && m.licenseKind !== 'none').map(([id, m]) => `<a class="card" href="#film-${esc(id)}"><span class="im"><img src="${esc(safeUrl(m.poster))}" alt=""><b>쇼츠 ${filmShorts(id).length}개</b></span><strong>${esc(m.title)}</strong><span class="sm dim">${filmMeta(m)}</span><span class="sm">${safeWords(id).slice(0, 3).map(k => esc(k.w)).join(', ')}</span></a>`).join('') || '<p class="dim">공개된 영화가 아직 없어요.</p>';
  if (!ok) return $('filmpage').innerHTML = `<a class="back" href="#films">영화 목록</a><p class="dim">${S.loaded ? '이 영화는 지금 볼 수 없어요.' : '불러오는 중이에요.'}</p>`;
  const l = filmShorts(id); $('filmpage').innerHTML = `<a class="back" href="#films">영화 목록</a><h1>${esc(m.title)}</h1><p class="dim sm">${filmMeta(m)}</p><p class="about">${esc(m.about || '')}</p><div class="row words">${safeWords(id).slice(0, 6).map(k => `<button class="pill" data-kw="${esc(k.w)}">${esc(k.w)}</button>`).join('')}</div><div class="row bar2"><h2>쇼츠 ${l.length}개</h2><button class="btn" data-film="${esc(id)}">처음부터 이어 보기</button><button class="pill" data-movie="${esc(id)}">영화 전체 보기</button><button class="pill" data-seen="${esc(id)}" aria-pressed="${!!S.me.seen[id]}">이 영화 봤어요</button></div><div class="grid">${l.map(s => card(s, true)).join('')}</div><p class="sm dim credit">${esc([m.excerpt, m.license, m.credit].filter(Boolean).join('. '))}</p>${ytId(m.source) ? `<a class="sm dim" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${ytId(m.source)}">유튜브에서 원본 보기</a>` : ''}` }

/* ---------- 쇼츠 ---------- */
const I = { like: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>', save: '<path d="M6 4h12v16l-6-4-6 4z"/>', ask: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', next: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>', word: '<path d="M4 20l4-1L19 8l-3-3L5 16zM13 20h7"/>', more: '<path d="M5 7h14M5 12h14M5 17h14"/>' };
const rb = (a, l, on) => `<button data-a="${a}" ${on === undefined ? '' : `aria-pressed="${!!on}"`}><svg viewBox="0 0 24 24" aria-hidden="true">${I[a]}</svg>${l}</button>`;
const feedEl = $('v-shorts'); let playing = null, feedKey = '';
// 전체 쇼츠는 매번 섞어서 보여준다. 같은 영화가 연달아 나오지 않게 고른다
function shuffled(last) { const pool = shown().map(s => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(x => x[1]), out = []; let prev = S.scenes.find(s => s.id === last);
  while (pool.length) { const left = {}; for (const s of pool) left[s.movieId] = (left[s.movieId] || 0) + 1; const top = Math.max(...Object.values(left)), ok = s => s.movieId !== prev?.movieId;
    let i = top * 2 > pool.length ? pool.findIndex(s => ok(s) && left[s.movieId] === top) : -1; if (i < 0) i = pool.findIndex(ok); if (i < 0) i = pool.findIndex(s => s.id !== prev?.id); if (i < 0) i = 0; prev = pool.splice(i, 1)[0]; out.push(prev.id) } return out }
const shortHtml = s => `<section class="short" data-id="${esc(s.id)}"><div class="stage${S.fill ? ' fill' : ''}"><img class="bg" src="${esc(safeUrl(s.thumb))}" alt="">${ytId(film(s).url) ? `<div class="yt"></div>` : `<video playsinline preload="none" poster="${esc(safeUrl(s.thumb))}" aria-label="${esc(s.title)}"></video>`}<div class="ctx">${esc(s.context)}<small>${esc(film(s).title)}${film(s).year ? ', ' + esc(film(s).year) : ''}</small></div><div class="cue"></div><div class="info"><div class="where"><span>영화 ${mmss(s.start)} 지점</span>${spot(s)}<button class="pill" data-a="movie">영화로 보기</button></div><p>${esc(s.spoiler > 0 && S.guard && !S.me.seen[s.movieId] ? s.emotion + ', ' + s.situation : s.desc)}</p><div class="kws">${(s.keywords || []).map(k => `<button data-kw="${esc(k.w)}">${esc(k.w)}</button>`).join('')}</div></div><div class="rail">${rb('like', '좋아요', S.me.likes[s.id])}${rb('save', '저장', S.me.saved[s.id])}${rb('ask', '질문')}${rb('next', '비슷한')}${rb('word', '떠오른')}${rb('more', '설정')}</div><div class="bar"><i></i></div></div></section>`;
// 끝에 가까워지면 다시 섞은 쇼츠를 뒤에 이어 붙인다
function moreShorts(el) { if (S.feed?.ids || [...feedEl.children].indexOf(el) < feedEl.children.length - 2) return; const add = shuffled(S.order.at(-1)); S.order = [...S.order, ...add]; feedKey = feedList().map(s => s.id).join();
  feedEl.insertAdjacentHTML('beforeend', add.map(i => shortHtml(S.scenes.find(s => s.id === i))).join('')); for (const e of [...feedEl.children].slice(-add.length)) io.observe(e) }
function feedList() { return (S.feed?.ids || (S.order?.length ? S.order : S.order = shuffled())).map(i => S.scenes.find(s => s.id === i)).filter(s => s && shown().includes(s)) }
function drawFeed(startId) { const l = feedList(), key = l.map(s => s.id).join(); 
  if (key !== feedKey || !feedEl.children.length) { feedKey = key; stop(); feedEl.innerHTML = l.map(shortHtml).join('') || '<p class="wrap dim">볼 수 있는 쇼츠가 아직 없어요.</p>';
    for (const e of feedEl.querySelectorAll('.short')) io.observe(e) }
  $('feedbar').hidden = !S.feed?.label || $('v-shorts').hidden; $('feedbar').firstChild.textContent = S.feed?.label || ''; $('feedbar').lastChild.textContent = S.feed?.back ? '목록' : '전체 보기';
  if (startId) feedEl.querySelector(`[data-id="${CSS.escape(startId)}"]`)?.scrollIntoView() }
const io = new IntersectionObserver(es => { for (const e of es) if (e.intersectionRatio > .6 && !feedEl.hidden) { play(e.target); moreShorts(e.target) } }, { root: feedEl, threshold: [.61] });
const blobs = {}; async function blobOf(url) { return blobs[url] ??= fetch(url).then(r => { if (!r.ok) throw Error(r.status); return r.blob() }).then(b => URL.createObjectURL(b)).catch(e => { delete blobs[url]; throw e }) }
// 잘라둔 쇼츠가 있으면 그걸, 없으면 원본의 해당 구간을 튼다
async function load(v, s) { if (v.open) return v.open(s); const m = film(s), part = !s.clip, src = safeUrl(s.clip || S.live[s.movieId] || m.url); v.dataset.base = part ? s.start : 0; v.dataset.len = s.end - s.start; if (!src) throw Error('no source');
  v.preload = 'auto'; v.src = src; await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = no });
  if (!v.videoWidth) throw { name: '화면 형식을 읽지 못함' };
  if (part && s.start > 0) { if (!v.seekable.length || v.seekable.end(v.seekable.length - 1) < s.start) { v.src = await blobOf(src); await new Promise(ok => v.onloadedmetadata = ok) } v.currentTime = s.start } }
function stop() { if (playing) { playing.v.pause(); playing.v.removeAttribute('src'); playing.v.load(); playing.el.querySelectorAll('.spo,.tapsnd').forEach(x => x.remove()); playing = null } }
async function play(el) { if (playing?.el === el) return; stop(); const s = S.scenes.find(x => x.id === el.dataset.id), v = mediaOf(el, s), st = el.querySelector('.stage'); const me = playing = { el, s, v, open: false };
  if (S.mute) { const b = document.createElement('button'); b.className = 'tapsnd'; b.textContent = '소리 켜기'; b.onclick = () => { S.mute = v.muted = false; b.remove() }; st.append(b) }
  v.muted = S.mute; const cue = el.querySelector('.cue'), bar = el.querySelector('.bar i'); let shownCue = '';
  v.ontimeupdate = () => { const t = v.currentTime - v.dataset.base, L = +v.dataset.len; bar.style.width = Math.min(100, t / L * 100) + '%';
    const c = S.subs_on && (s.cues || []).find(c => t >= c.s && t < c.e)?.t || ''; if (c !== shownCue) { shownCue = c; cue.innerHTML = c ? `<span>${esc(c)}</span>` : '' }
    if (s.spoiler > 0 && s.reveal != null && t >= s.reveal && S.guard && !me.open && !S.me.seen[s.movieId]) { v.pause(); if (!st.querySelector('.spo')) { const d = document.createElement('div'); d.className = 'spo'; d.innerHTML = `<h2>여기서부터 스포일러예요</h2><p class="dim">${esc(film(s).title)}, 결정적인 순간 직전에 멈췄어요.</p><button class="btn" data-a="open">그래도 계속 보기</button><button class="btn q" data-a="seen">이 영화 봤어요</button>`; st.append(d) } return }
    if (t >= L - .08) { v.currentTime = +v.dataset.base; v.play().catch(() => {}) } };
  v.onended = () => { v.currentTime = +v.dataset.base; v.play().catch(() => {}) };
  try { await load(v, s); if (playing === me) await v.play() } catch (e) { if (playing === me && e?.name !== 'AbortError' && e?.name !== 'NotAllowedError') (window.playTrouble || (() => toast('이 영상을 재생하지 못했어요.')))(s, v, e) } }
const openFilm = (id, start) => openFeed(filmShorts(id).map(s => s.id), S.movies[id].title, start, id);
function openFeed(ids, label, start, back) { if (!ids) { S.order = shuffled(); if (start) S.order = [start, ...S.order.filter(i => i !== start)] } start ||= (ids || S.order)[0]; S.feed = ids ? { ids, label, back } : null; feedKey = ''; if (location.hash === '#shorts') { drawFeed(start); } else { S.start = start; location.hash = 'shorts' } }
// 키워드를 누르면 영상을 틀지 않고 그 단어로 검색한 결과를 보여준다
function kwSearch(w) { const run = () => { $('q').value = w; for (const i of ['f-emo', 'f-sit', 'f-film']) $(i).value = ''; const h = textHits(w); setHits(w, h, h.length ? h.length + '개 장면을 찾았어요.' : '아직 이 단어로 연결된 장면이 없어요.') };
  if (!$('v-home').hidden) return run(); addEventListener('hashchange', run, { once: true }); location.hash = 'home' }
function similar(s) { if (!s) return []; const ks = new Set(s.keywords.map(k => norm(k.w))); return shown().filter(x => x.id !== s.id).map(x => ({ x, p: (x.emotion === s.emotion) * 3 + (x.situation === s.situation) * 3 + (x.movieId !== s.movieId) * 2 + x.keywords.filter(k => ks.has(norm(k.w))).length * 4 })).sort((a, b) => b.p - a.p).map(o => o.x) }
$('feedbar').lastChild.onclick = () => S.feed?.back ? location.hash = 'film-' + S.feed.back : openFeed(null);
feedEl.addEventListener('click', e => { const b = e.target.closest('button'), el = e.target.closest('.short'); if (!el) return; const s = S.scenes.find(x => x.id === el.dataset.id);
  if (!b) { const v = mediaOf(el, s); if (!el.querySelector('.spo')) v.paused ? v.play().catch(() => {}) : v.pause(); return }
  if (b.dataset.kw) { S.start = s.id; return kwSearch(b.dataset.kw) } const a = b.dataset.a;
  if (a === 'like' || a === 'save') { const k = a === 'like' ? 'likes' : 'saved', on = !S.me[k][s.id]; S.me[k] = { ...S.me[k], [s.id]: on }; b.setAttribute('aria-pressed', on); saveMe() }
  if (a === 'open' || a === 'seen') { if (a === 'seen') { S.me.seen = { ...S.me.seen, [s.movieId]: true }; saveMe() } if (playing) playing.open = true; el.querySelector('.spo').remove(); mediaOf(el, s).play().catch(() => {}) }
  if (a === 'movie') return openMovie(s.movieId, s); if (a === 'ask') askSheet(s); if (a === 'word') wordSheet(s); if (a === 'more') moreSheet(s);
  if (a === 'next') sheet('비슷한 장면', similar(s).slice(0, 6).map(x => `<button class="mini" data-play="${esc(x.id)}"><span class="im">${pic(x)}</span><span><strong>${esc(x.keywords[0]?.w || x.title)}</strong><span class="sm dim">${esc(film(x).title)}, ${esc(x.emotion)}, ${esc(x.situation)}</span></span></button>`).join('') || '<p>아직 비슷한 장면이 없어요.</p>') });
addEventListener('keydown', e => { if (feedEl.hidden || $('sheet').open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); feedEl.scrollBy({ top: d * feedEl.clientHeight, behavior: 'smooth' }) } });

/* ---------- 시트 ---------- */
function sheet(t, html) { $('shtitle').textContent = t; $('shbody').innerHTML = html; if (!$('sheet').open) $('sheet').showModal() }
let askCtl; $('shx').onclick = () => $('sheet').close(); $('sheet').addEventListener('close', () => askCtl?.abort()); $('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close() });
function askSheet(s) { const turns = []; const safe = S.guard && !S.me.seen[s.movieId];
  sheet('이 장면에 대해 묻기', `<div class="row">${['앞뒤 상황이 뭐야?', '이 키워드가 왜 중요해?', '이 장면에서 볼 만한 건?'].map(q => `<button class="pill" data-q="${q}">${q}</button>`).join('')}</div><div class="log" aria-live="polite"></div><form class="ask"><input id="askq" aria-label="질문" placeholder="궁금한 걸 물어보세요"><button class="btn">보내기</button></form>`);
  const log = $('shbody').querySelector('.log'), f = $('shbody').querySelector('form'), add = (t, me) => { const p = document.createElement('p'); p.textContent = t; if (me) p.className = 'me'; log.append(p); return p };
  const go = async q => { if (!q || f.dataset.busy) return; if (!S.sample) return needKey(); f.dataset.busy = 1; f.reset(); add(q, 1); const out = add('생각하는 중'); turns.push({ role: 'user', content: q }); askCtl = new AbortController();
    try { const r = await S.sample([{ role: 'user', content: `너는 영화 장면 안내자다. 아래 장면 자료를 근거로 한국어 존댓말, 3문장 이내로 답해라. 자료에 없는 내용은 모른다고 하거나 추측임을 밝혀라. 마크다운을 쓰지 마라.${safe ? ' 사용자는 영화를 아직 안 봤다. 결말과 이 장면 뒤의 일은 말하지 마라.' : ''}\n영화: ${film(s).title} (${film(s).original || ''}, ${film(s).year || ''})\n소개: ${film(s).about || ''}\n장면: ${s.title}. ${s.desc}\n감정: ${s.emotion}, 상황: ${s.situation}\n키워드: ${s.keywords.map(k => k.w + '(' + (k.why || '') + ')').join(', ')}\n대사: ${(s.cues || []).map(c => c.t).join(' / ')}` }, ...turns], { cache: false, signal: askCtl.signal, onText: ({ text }) => out.textContent = text }); turns.push({ role: 'assistant', content: r.text }); out.textContent = r.text }
    catch (e) { turns.pop(); out.textContent = e.code === 'cancelled' ? '멈췄어요.' : aiErr(e) } delete f.dataset.busy };
  f.onsubmit = e => { e.preventDefault(); go($('askq').value.trim()) }; $('shbody').querySelectorAll('[data-q]').forEach(b => b.onclick = () => go(b.dataset.q)) }
function wordSheet(s) { const w = {}; for (const r of S.recall) if (r.sceneId === s.id) w[r.word] = (w[r.word] || 0) + 1; const l = Object.entries(w).sort((a, b) => b[1] - a[1]), ai = new Set(s.keywords.map(k => norm(k.w))), hit = l.filter(x => ai.has(norm(x[0]))).reduce((a, x) => a + x[1], 0), n = l.reduce((a, x) => a + x[1], 0);
  sheet('이 장면 하면 떠오르는 단어는?', `<form class="ask"><input id="recq" maxlength="20" aria-label="떠오르는 단어" placeholder="단어 하나만"><button class="btn">남기기</button></form><p class="dim sm" style="margin-top:14px">${n ? `지금까지 ${n}개 중 ${hit}개가 AI 키워드와 같아요.` : '아직 남긴 단어가 없어요.'}</p><div class="kws">${l.map(([a, b]) => `<button data-kw="${esc(a)}" style="font-size:22px">${esc(a)} ${b}</button>`).join('')}</div>`);
  $('shbody').querySelector('form').onsubmit = async e => { e.preventDefault(); const word = $('recq').value.trim(); if (!word) return; if (!S.db) return toast('데이터베이스에 연결된 화면에서 남길 수 있어요.');
    const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); try { await S.db.doc('recall/' + id).set({ sceneId: s.id, word, at: Date.now() }); $('sheet').close(); toast('단어를 저장했어요.') } catch { toast('저장하지 못했어요. 이 페이지에 쓸 권한이 있는지 확인해주세요.') } } }
function moreSheet() { const sw = (k, l) => `<button class="pill" data-sw="${k}" aria-pressed="${S[k]}">${l}</button>`; sheet('보기 설정', `<div class="row">${sw('guard', '스포일러 가리기')}${sw('subs_on', '자막')}${sw('fill', '화면 꽉 채우기')}<button class="pill" data-sw="mute" aria-pressed="${!S.mute}">소리</button></div>`);
  $('shbody').onclick = e => { const k = e.target.dataset.sw; if (!k) return; S[k] = !S[k]; e.target.setAttribute('aria-pressed', k === 'mute' ? !S.mute : S[k]); feedEl.querySelectorAll('.stage').forEach(x => x.classList.toggle('fill', S.fill)); if (playing) { playing.v.muted = S.mute; if (!S.mute) playing.el.querySelector('.tapsnd')?.remove() } } }
document.addEventListener('click', e => { const b = e.target.closest('[data-play],[data-kw],[data-film],[data-seen],[data-movie]'); if (!b || (feedEl.contains(b))) return; if ($('sheet').open) $('sheet').close();
  if (b.dataset.movie) return openMovie(b.dataset.movie);
  if (b.dataset.play && filmId()) return openFilm(filmId(), b.dataset.play);
  if (b.dataset.play) { const id = b.dataset.play, l = current().map(s => s.id); openFeed(S.hits && l.includes(id) ? l : null, S.hits && l.includes(id) ? $('rtitle').textContent : '', id) }
  else if (b.dataset.kw) kwSearch(b.dataset.kw);
  else if (b.dataset.film) openFilm(b.dataset.film);
  else { const m = b.dataset.seen; S.me.seen = { ...S.me.seen, [m]: !S.me.seen[m] }; b.setAttribute('aria-pressed', S.me.seen[m]); saveMe(); draw() } });

/* ---------- 내 기록 ---------- */
let saving = Promise.resolve(); function saveMe() { const d = JSON.parse(JSON.stringify(S.me)); if (S.db && S.uid && S.meReady) saving = saving.then(() => S.db.doc(`data/users/${S.uid}/me`).set(d)).catch(() => toast('내 기록을 저장하지 못했어요.')) }

/* ---------- 화면 전환과 시작 ---------- */
function route() { const v = ({ '#shorts': 'shorts', '#films': 'films', '#studio': 'studio' })[location.hash] || (filmId() ? 'films' : watchId() ? 'watch' : 'home'); if (v !== 'watch') closeMovie(); for (const x of ['home', 'shorts', 'films', 'studio', 'watch']) $('v-' + x).hidden = x !== v; document.querySelectorAll('nav a').forEach(a => a.hash === '#' + (v === 'watch' ? 'films' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); if (v !== 'shorts') { stop(); $('feedbar').hidden = true } draw(v); if (v === 'films') $('v-films').scrollTop = 0 }
function draw(v) { v ||= ['home', 'shorts', 'films', 'studio', 'watch'].find(x => !$('v-' + x).hidden); if (v === 'home') drawHome(); if (v === 'films') drawFilms(); if (v === 'watch') drawWatch(); if (v === 'shorts') { drawFeed(S.start); S.start = null } if (v === 'studio') window.drawStudio?.() }
let drawT; const later = () => { clearTimeout(drawT); drawT = setTimeout(() => draw(), 60) };
addEventListener('hashchange', route);
document.querySelector('nav a[href="#shorts"]').addEventListener('click', e => { e.preventDefault(); openFeed(null) });
async function boot() { route(); 
  cap('sample').then(x => { S.sample = x; later() }); cap('assets').then(x => { S.assets = x; later() });
  const t = setTimeout(() => { if (!S.loaded) { S.loaded = true; later() } }, 12000);
  S.db = await cap('db'); if (!S.db) { S.loaded = true; S.nodb = true; clearTimeout(t); return later() }
  const sub = (c, f) => S.db.collection(c).onSnapshot(sn => { f(sn.docs.map(d => ({ id: d.id, ...d.data() }))); later() }, () => { S.loaded = true; later() });
  let gotM, gotS; const done = () => { if (gotM && gotS) { S.loaded = true; clearTimeout(t) } };
  sub('movies', l => { S.movies = Object.fromEntries(l.map(m => [m.id, m])); gotM = 1; done() });
  sub('scenes', l => { S.scenes = l.sort((a, b) => a.movieId === b.movieId ? a.n - b.n : (a.movieId < b.movieId ? 1 : -1)); gotS = 1; done() });
  sub('subtitles', l => { S.subs = Object.fromEntries(l.map(x => [x.id, x.cues || []])) }); sub('recall', l => { S.recall = l });
  const u = await cap('user'); S.uid = await u?.id?.().catch(() => null); if (S.uid) try { const d = await S.db.doc(`data/users/${S.uid}/me`).get(); if (d.exists) S.me = { likes: {}, saved: {}, seen: {}, ...JSON.parse(JSON.stringify(d.data())) }; S.meReady = true; feedKey = ''; later() } catch {} }
addEventListener('DOMContentLoaded', boot);
