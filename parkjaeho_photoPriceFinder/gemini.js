// 깃허브 페이지용 AI 연결. Claude 밖에서는 방문자가 넣은 본인의 Gemini 키로 사진 분석과 웹 검색을 한다.
// 키는 이 브라우저에만 저장되고 Google에만 보낸다. 저장소 파일에는 절대 키를 적지 않는다.
if (!window.claude) {
  const STORE = 'photo-price-gemini-key';
  const LOOK = 'gemini-3.5-flash-lite';    // 사진 분석
  const SEARCH = 'gemini-2.5-flash-lite';  // 구글 검색 연동이 무료 등급에서 되는 모델
  let mem = '';
  const getKey = () => { try { return localStorage.getItem(STORE) || mem } catch { return mem } };
  const setKey = k => { mem = k; try { k ? localStorage.setItem(STORE, k) : localStorage.removeItem(STORE) } catch {} };

  const ERR = {
    400: 'Gemini가 요청을 처리하지 못했어요. 키가 맞는지 확인해 주세요.',
    401: 'Gemini 키가 맞지 않아요.', 403: 'Gemini 키가 막혔거나 권한이 없어요.',
    404: '이 키로는 필요한 Gemini 모델을 쓸 수 없어요.',
    429: 'Gemini 무료 한도에 걸렸어요. 1분 뒤에도 안 되면 내일 다시 시도해 주세요.',
    500: 'Gemini 서버에 문제가 있어요. 잠시 뒤 다시 시도해 주세요.', 503: 'Gemini가 붐비고 있어요. 잠시 뒤 다시 시도해 주세요.'
  };
  const wait = (ms, signal) => new Promise((ok, no) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); no({ code: 'cancelled' }) }, { once: true });
  });
  const b64 = blob => new Promise((ok, no) => {
    const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob);
  });

  // 무료 등급은 분당 횟수가 적어서 한 번에 두 개씩만 보낸다
  let running = 0; const line = [];
  const turn = async (fn, signal) => {
    if (running >= 2) await new Promise(ok => line.push(ok)); else running++;
    try { if (signal?.aborted) throw { code: 'cancelled' }; return await fn() }
    finally { const next = line.shift(); next ? next() : running-- }
  };

  async function call(prompt, o = {}, json) {
    if (!getKey()) throw { code: 'none' };
    const parts = [{ text: prompt }];
    for (const i of [o.images || []].flat()) parts.push({ inlineData: { mimeType: i.type || 'image/jpeg', data: await b64(i) } });
    const body = { contents: [{ role: 'user', parts }] };
    if (o.webSearch) body.tools = [{ google_search: {} }];
    else if (json) body.generationConfig = { responseMimeType: 'application/json' };
    return turn(async () => {
      for (let n = 0; ; n++) {
        let r;
        try {
          r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${o.webSearch ? SEARCH : LOOK}:generateContent`, {
            method: 'POST', signal: o.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getKey() }, body: JSON.stringify(body) });
        } catch (e) { throw e.name === 'AbortError' ? { code: 'cancelled' } : { say: 'Gemini에 연결하지 못했어요. 인터넷을 확인해 주세요.' } }
        if (r.ok) {
          const c = (await r.json()).candidates?.[0], text = (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
          if (!text) throw { say: 'AI가 답을 만들지 못했어요. 다시 시도해 주세요.' };
          return { text, meta: c.groundingMetadata };
        }
        if ((r.status === 503 && n < 3) || (r.status === 429 && n < 2)) { await wait(r.status === 429 ? 25000 : 4000, o.signal); continue }
        throw { say: ERR[r.status] || `Gemini 오류가 났어요. (${r.status})` };
      }
    }, o.signal);
  }

  const parse = t => { try { return JSON.parse(t.slice(t.search(/[{[]/), Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')) + 1)) } catch { throw { code: 'invalid_json' } } };
  const host = u => { try { return new URL(u).hostname.replace(/^(www|m)\./, '') } catch { return '' } };

  // AI가 적은 상품 주소는 틀릴 수 있다. 구글이 실제로 참고한 페이지 중 같은 사이트가 하나뿐이면 그 링크로 바꾼다.
  function ground(text, meta) {
    const web = (meta?.groundingChunks || []).map(c => c.web).filter(w => /^https:/.test(w?.uri || ''));
    let data; try { data = parse(text) } catch { return { text, sources: [] } }
    const sources = [];
    for (const o of Array.isArray(data?.offers) ? data.offers : []) {
      const h = host(o?.url), same = web.filter(w => h && (w.title || '').replace(/^(www|m)\./, '') === h);
      if (same.length === 1) { o.link = same[0].uri; sources.push({ url: o.url, title: o.title }) }
    }
    return { text: JSON.stringify(data), sources };
  }

  // 구글 검색 결과를 쓸 때는 구글이 준 검색 제안을 함께 보여줘야 한다
  function suggest(meta) {
    const html = meta?.searchEntryPoint?.renderedContent; if (!html) return;
    const box = document.getElementById('gsug'); if (!box) return;
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-popups allow-popups-to-escape-sandbox'); f.title = 'Google 검색 제안';
    f.srcdoc = '<base target="_blank">' + html; box.hidden = false; box.append(f);
    while (box.querySelectorAll('iframe').length > 6) box.querySelector('iframe').remove();
  }

  const sample = async (p, o) => { const { text, meta } = await call(p, o); suggest(meta); return ground(text, meta) };
  sample.json = async (p, o) => { const { text, meta } = await call(p, o, true); suggest(meta); return parse(text) };
  sample.limits = async () => ({ images: { maxCount: 13 }, webSearch: true });
  // 구글 렌즈 자동 검색. lens-worker.js를 배포한 주소를 넣으면 켜진다. 비워 두면 렌즈 없이 동작한다.
  const LENS_URL = '';
  async function shrink(blob) {
    const b = await createImageBitmap(blob), c = document.createElement('canvas');
    for (let side = 1000, q = .85; ; side *= .8, q -= .05) {
      const k = Math.min(1, side / Math.max(b.width, b.height));
      c.width = Math.max(1, b.width * k | 0); c.height = Math.max(1, b.height * k | 0);
      c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
      const p = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
      if (p.size < 450000 || side < 300) return p;
    }
  }
  const toBlob = i => new Blob([Uint8Array.from(atob(i.data), c => c.charCodeAt(0))], { type: i.type });
  async function lens(blob, signal) {
    const r = await fetch(LENS_URL, { method: 'POST', signal, headers: { 'Content-Type': 'image/jpeg' }, body: await shrink(blob) });
    if (!r.ok) return null;
    const items = ((await r.json()).items || []).map(x => ({ ...x, blob: x.image ? toBlob(x.image) : null, image: undefined }));
    return { items, titles: items.map(x => x.title).filter(Boolean) };
  }

  window.claude = { standalone: true, lens: LENS_URL ? lens : null, use: async () => getKey() ? sample : null };

  addEventListener('DOMContentLoaded', () => {
    const $ = i => document.getElementById(i), show = on => {
      $('gon').hidden = !on; $('goff').hidden = on; if (!on) $('gkey').value = '';
    };
    $('gform').onsubmit = e => { e.preventDefault(); const k = $('gkey').value.trim(); if (!k) return; setKey(k); show(true); $('msg').textContent = '' };
    $('gdel').onclick = () => { setKey(''); show(false) };
    show(!!getKey());
  });
}
