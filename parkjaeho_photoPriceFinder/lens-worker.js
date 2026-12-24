// 구글 렌즈 중간 서버 (Cloudflare Workers용)
// 사진을 받아 SerpApi의 Google Lens로 검색하고, 필요한 정보(제목, 판매처, 링크, 가격, 작은 사진)만 돌려준다.
// SerpApi 키는 코드에 적지 말고 Workers 설정의 Secret에 SERPAPI_KEY라는 이름으로 넣는다. 웹 검색도 맡기려면 TAVILY_KEY도 넣는다.
const ALLOWED = ['https://gfaid.github.io'];
const MAX_BYTES = 480_000; // SerpApi 이미지 업로드 한도는 500KB
const CURRENCY = { '₩': 'KRW', '￦': 'KRW', '$': 'USD', 'US$': 'USD', '¥': 'JPY', '€': 'EUR', '£': 'GBP' };

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = {
      'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
      'Access-Control-Allow-Headers': 'Content-Type, X-Search-Key', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin',
    };
    const reply = (data, status = 200) => Response.json(data, { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' || !ALLOWED.includes(origin)) return reply({ error: 'not_allowed' }, 403);

    if ((request.headers.get('Content-Type') || '').startsWith('application/json')) { // 웹 검색 (선택: TAVILY_KEY를 넣었을 때)
      const key = request.headers.get('X-Search-Key') || env.TAVILY_KEY; // 방문자가 넣은 키를 먼저 쓴다
      if (!key) return reply({ error: 'no_key' }, 401);
      try {
        const b = await request.json(), strings = v => Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 20) : undefined;
        const r = await fetch('https://api.tavily.com/search', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify({ query: String(b.query || '').slice(0, 350), max_results: 10, include_images: true, include_domains: strings(b.include_domains) }) });
        return r.ok ? reply({ results: (await r.json()).results || [] }) : reply({ error: 'search' }, r.status);
      } catch { return reply({ error: 'failed' }, 502) }
    }
    if (!env.SERPAPI_KEY) return reply({ error: 'no_key' }, 500);
    const photo = await request.arrayBuffer();
    if (!photo.byteLength || photo.byteLength > MAX_BYTES) return reply({ error: 'bad_size' }, 413);
    try {
      const form = new FormData();
      form.append('api_key', env.SERPAPI_KEY);
      form.append('image', new Blob([photo], { type: 'image/jpeg' }), 'photo.jpg');
      const up = await (await fetch('https://serpapi.com/image', { method: 'POST', body: form })).json();
      if (!up.image_id) return reply({ error: 'upload' }, 502);

      const q = new URLSearchParams({ engine: 'google_lens', type: 'visual_matches', image_id: up.image_id, country: 'kr', hl: 'ko', api_key: env.SERPAPI_KEY });
      const res = await fetch('https://serpapi.com/search.json?' + q);
      if (res.status === 429) return reply({ error: 'limit' }, 429);
      const found = ((await res.json()).visual_matches || []).filter(m => /^https:/.test(m.link || '')).slice(0, 20);
      const items = await Promise.all(found.map(async (m, n) => ({
        title: m.title || '', store: m.source || '', url: m.link,
        price: m.price?.extracted_value || null,
        currency: CURRENCY[m.price?.currency] || (/₩|원/.test(m.price?.value || '') ? 'KRW' : m.price?.currency || ''),
        used: /used|pre-owned|중고/i.test(m.condition || ''), soldout: m.in_stock === false,
        thumb: m.thumbnail || '', image: n < 12 ? await small(m.thumbnail) : null, // 사진끼리 비교할 때 쓴다
      })));
      return reply({ items });
    } catch {
      return reply({ error: 'failed' }, 502); // 오류 내용에 키가 든 주소가 있을 수 있어 그대로 보내지 않는다
    }
  },
};

async function small(url) {
  if (!/^https:\/\/(encrypted-tbn\d\.gstatic\.com|serpapi\.com)\//.test(url || '')) return null;
  try {
    const r = await fetch(url), type = r.headers.get('content-type') || '';
    if (!r.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    if (b.length > 100_000) return null;
    let s = ''; for (const x of b) s += String.fromCharCode(x);
    return { type: type.split(';')[0], data: btoa(s) };
  } catch { return null }
}
