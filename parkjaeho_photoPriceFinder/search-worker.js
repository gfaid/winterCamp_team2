// 사진으로 최저가 찾기: 인터넷용 중간 서버 (Cloudflare Workers 무료 요금제)
// 브라우저는 다른 사이트를 직접 읽을 수 없어서, 이 서버가 대신 가져다준다. 내용 분석은 방문자의 브라우저가 한다.
// 키는 여기에 적지 않는다. 방문자가 화면에 넣은 자기 키를 그대로 전달하고, 저장하거나 기록하지 않는다.
const ALLOWED = ['https://gfaid.github.io', 'https://qkrwogh722-star.github.io']; // 이 홈페이지에서 온 요청만 받는다
const BOT = 'PhotoPriceFinder', AGENT = `Mozilla/5.0 (compatible; ${BOT}/1.0)`, MAX = 4_000_000;
const ROBOTS = new Map();

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '', ok = ALLOWED.includes(origin);
    const cors = { 'Access-Control-Allow-Origin': ok ? origin : ALLOWED[0], 'Access-Control-Allow-Headers': 'Content-Type, X-Search-Key, X-Lens-Key',
      'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Expose-Headers': 'X-State, X-Final, X-Kind', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
    const reply = (data, status = 200) => Response.json(data, { status, headers: { ...cors, 'Cache-Control': 'no-store' } });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method === 'GET') return new Response('사진으로 최저가 찾기 검색 서버가 켜져 있어요. 이 주소를 홈페이지에 연결하면 돼요.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (request.method !== 'POST' || !ok) return reply({ error: 'not_allowed' }, 403);
    try {
      const path = new URL(request.url).pathname;
      if (path === '/api') return await search(request, reply);
      if (path === '/get') return await page(await request.json(), reply, cors);
      if (path.startsWith('/lens/')) return await lens(path.slice(6), request, reply);
      return reply({ error: 'not_found' }, 404);
    } catch { return reply({ error: 'failed' }, 502) } // 오류 내용에 키가 든 주소가 있을 수 있어 그대로 보내지 않는다
  },
};

// 웹 검색 (Tavily). 키가 없으면 키 없이 쓰는 무료 방식으로 검색한다
async function search(request, reply) {
  const key = (request.headers.get('X-Search-Key') || '').trim(), b = await request.json();
  const body = { query: String(b.query || '').slice(0, 350), max_results: 10, include_images: true };
  if (b.include_raw_content === true) body.include_raw_content = true;
  if (Array.isArray(b.include_domains)) body.include_domains = b.include_domains.filter(d => typeof d === 'string').slice(0, 20);
  const r = await fetch('https://api.tavily.com/search', { method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : { 'X-Tavily-Access-Mode': 'keyless' }) } });
  return r.ok ? pass(r, 'application/json', reply) : reply({ error: 'search' }, r.status);
}

// 공개된 https 주소만 연다
function safe(url) {
  try {
    const u = new URL(url), h = u.hostname;
    return u.protocol === 'https:' && !u.port && !u.username && /\.[a-z]{2,}$/i.test(h) && !/\.(workers\.dev|local|internal|localhost)$/i.test(h) ? u : null;
  } catch { return null }
}
// 사이트가 robots.txt로 막은 주소는 읽지 않는다
async function allowed(u) {
  if (!ROBOTS.has(u.host)) {
    let rules = [];
    try {
      const r = await fetch(`https://${u.host}/robots.txt`, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(8000) });
      if (r.ok) rules = robots((await r.text()).slice(0, 200_000));
    } catch { return false }
    if (ROBOTS.size > 300) ROBOTS.clear();
    ROBOTS.set(u.host, rules);
  }
  const path = u.pathname + u.search; let best = { size: -1, allow: true };
  for (const r of ROBOTS.get(u.host)) if (r.test.test(path) && (r.size > best.size || r.size === best.size && r.allow)) best = r;
  return best.allow;
}
function robots(text) {
  const groups = []; let names = [], open = false, now;
  for (const line of text.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { if (!open) { names = []; now = { names, rules: [] }; groups.push(now) } names.push(v.toLowerCase()); open = true }
    else if (k === 'allow' || k === 'disallow') {
      open = false; if (!now || !v) continue;
      const end = v.endsWith('$'), p = (end ? v.slice(0, -1) : v).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*');
      try { now.rules.push({ allow: k === 'allow', size: v.length, test: new RegExp('^' + p + (end ? '$' : '')) }) } catch {}
    } else open = false;
  }
  const mine = groups.filter(g => g.names.some(n => n !== '*' && BOT.toLowerCase().includes(n) && n)), use = mine.length ? mine : groups.filter(g => g.names.includes('*'));
  return use.flatMap(g => g.rules);
}

// 상품 페이지나 상품 사진 하나를 가져와 그대로 흘려보낸다
async function page(b, reply, cors) {
  let u = safe(b.url); const img = b.kind === 'img';
  if (!u) return reply({ state: 'fail' });
  for (let n = 0; n < 5; n++) {
    if (!(img && /(^|\.)(gstatic\.com|serpapi\.com)$/.test(u.hostname)) && !await allowed(u)) return reply({ state: 'skip' });
    const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(12000),
      headers: { 'User-Agent': AGENT, Accept: img ? 'image/jpeg,image/png,image/webp' : 'text/html,*/*;q=0.8', 'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.6' } }).catch(() => null);
    if (!r) return reply({ state: 'fail' });
    if (r.status >= 300 && r.status < 400) { u = safe(new URL(r.headers.get('Location') || '', u).href.replace(/^http:/, 'https:')); if (!u) return reply({ state: 'fail' }); continue }
    if (r.status === 404 || r.status === 410) return reply({ state: 'dead' });
    const type = r.headers.get('Content-Type') || '';
    if (!r.ok || !(img ? /^image\/(jpeg|png|webp)/ : /html/).test(type) || Number(r.headers.get('Content-Length')) > MAX) return reply({ state: 'fail' });
    // 받는 쪽에서 웹페이지로 실행되지 않게 형식을 바꿔 보낸다
    return new Response(r.body, { headers: { ...cors, 'Content-Type': img ? type : 'application/octet-stream', 'X-Kind': type, 'X-State': 'ok', 'X-Final': u.href, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "sandbox; default-src 'none'" } });
  }
  return reply({ state: 'fail' });
}

// 구글 렌즈 (SerpApi). 방문자가 넣은 키로만 쓴다
async function lens(step, request, reply) {
  const key = (request.headers.get('X-Lens-Key') || '').trim(), S = 'https://serpapi.com';
  if (!key) return reply({ error: 'no_key' }, 401);
  if (step === 'check') { const r = await fetch(`${S}/account.json?` + new URLSearchParams({ api_key: key })); return r.ok ? reply({ left: (await r.json()).total_searches_left || 0 }) : reply({ error: 'lens' }, r.status) }
  if (step === 'image') {
    const photo = await request.arrayBuffer(); if (!photo.byteLength || photo.byteLength > 490_000) return reply({ error: 'size' }, 413);
    const form = new FormData(); form.append('api_key', key); form.append('image', new Blob([photo], { type: 'image/jpeg' }), 'photo.jpg');
    const r = await fetch(`${S}/image`, { method: 'POST', body: form }); if (!r.ok) return reply({ error: 'lens' }, r.status);
    const id = (await r.json()).image_id; return id ? reply({ id }) : reply({ error: 'upload' }, 502);
  }
  if (step === 'exact_matches' || step === 'visual_matches') {
    const { id } = await request.json();
    const r = await fetch(`${S}/search.json?` + new URLSearchParams({ engine: 'google_lens', type: step, image_id: String(id), country: 'kr', hl: 'ko', api_key: key }));
    if (!r.ok) return reply({ error: 'lens' }, r.status);
    return reply({ items: ((await r.json())[step] || []).slice(0, 30).map(m => ({ title: m.title, link: m.link, source: m.source, price: m.price, in_stock: m.in_stock, thumbnail: m.thumbnail })) });
  }
  return reply({ error: 'not_found' }, 404);
}
const pass = (r, type, reply) => { const out = new Headers(reply({}).headers); out.set('Content-Type', type); out.delete('Content-Length'); return new Response(r.body, { headers: out }) };
