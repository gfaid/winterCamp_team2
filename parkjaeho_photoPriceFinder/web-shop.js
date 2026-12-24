// 인터넷 홈페이지용 쇼핑몰 읽기. 중간 서버(search-worker.js)가 가져다준 페이지를 이 브라우저에서 분석한다.
// server.py의 같은 기능을 브라우저로 옮긴 것이라, 규칙을 바꿀 때는 두 곳을 함께 고친다.
window.webShop = (base, { web, small, shrink, lensKey, exchange }) => {
  const SHOPS = [['KREAM', 'https://kream.co.kr/search?keyword=', /\/products\/\d+$/, false], ['웍스아웃', 'https://www.worksout.co.kr/search/result?searchKeyword=', /\/products\/\d+$/, false],
    ['번개장터', 'https://m.bunjang.co.kr/search/products?q=', /\/products\/\d+$/, true], ['후루츠패밀리', 'https://fruitsfamily.com/search/', /\/product\/\w+/, true]];
  const SIGNS = { '$': 'USD', 'US$': 'USD', 'HK$': 'HKD', 'NT$': 'TWD', 'A$': 'AUD', 'C$': 'CAD', 'S$': 'SGD', '元': 'CNY', '위안': 'CNY', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '￥': 'JPY', '₩': 'KRW', '￦': 'KRW', '원': 'KRW', '엔': 'JPY', '円': 'JPY', '달러': 'USD', '유로': 'EUR', '파운드': 'GBP' };
  const CODES = 'KRW|USD|EUR|GBP|JPY|CNY|HKD|TWD|AUD|CAD|CHF|SGD|NZD|SEK|DKK|NOK|THB', MONEY = new RegExp(`(?:((?:US|HK|NT|[ACS])\\$|[$€£¥￥₩￦]|${CODES})\\s?)?(\\d[\\d.,]*\\d|\\d)(?:\\s?(원|엔|円|元|위안|달러|유로|파운드|€|£|${CODES}))?`, 'g');
  function amount(text, currency = '') {
    let s = String(text).replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, ''); if (!s) return 0;
    const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')), tail = s.length - last - 1, dec = last >= 0 && (tail === 1 || tail === 2);
    if (dec && !['KRW', 'JPY'].includes(currency)) s = s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
    else if (dec && s[last] === '.' && s.split('.').length === 2) s = s.replace(/,/g, ''); else s = s.replace(/[.,]/g, '');
    return Number(s) || 0;
  }
  function sale(text) { // 정가와 할인가가 함께 있으면 할인가를 고른다
    const found = []; for (const [, a, n, b] of text.replace(/\([^)]*\)/g, ' ').matchAll(MONEY)) { const g = a || b; if (!g) continue; const c = SIGNS[g] || g, v = amount(n, c); if (v >= (c === 'KRW' ? 1000 : 1)) found.push([v, c]) }
    if (!found.length) return [0, '']; if (/\d\s?%/.test(text) && found.length > 1 && found[0][1] === found[1][1]) return found[0][0] <= found[1][0] ? found[0] : found[1]; return found[0];
  }
  const join = (u, b) => { try { return new URL(u, b).href } catch { return '' } }, first = v => { while (Array.isArray(v)) v = v[0]; return v };
  // 한꺼번에 너무 많이 부르지 않게 여섯 개씩 보낸다. 같은 주소는 10분 동안 다시 묻지 않는다
  let busy = 0; const line = [], CACHE = new Map();
  async function turn(fn) { if (busy >= 6) await new Promise(ok => line.push(ok)); else busy++; try { return await fn() } finally { const n = line.shift(); n ? n() : busy-- } }
  const post = (path, body, signal, headers = {}) => fetch(base + path, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }).catch(e => { throw e.name === 'AbortError' ? { code: 'cancelled' } : { say: '검색 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.' } });
  async function open(url, signal) {
    const c = CACHE.get(url); if (c && Date.now() - c.at < 6e5) return c.v;
    const v = await turn(async () => {
      const r = await post('/get', { url }, signal), state = r.headers.get('X-State');
      if (state !== 'ok') return { state: r.ok ? (await r.json().catch(() => ({}))).state || 'fail' : 'fail' };
      const bytes = new Uint8Array(await r.arrayBuffer()), head = new TextDecoder('latin1').decode(bytes.slice(0, 2000)), set = ((r.headers.get('X-Kind') || '') + head).match(/charset=["']?([\w-]+)/i)?.[1] || 'utf-8';
      let t; try { t = new TextDecoder(set).decode(bytes) } catch { t = new TextDecoder().decode(bytes) }
      return { state: 'ok', final: r.headers.get('X-Final') || url, doc: new DOMParser().parseFromString(t, 'text/html') }; // 이렇게 읽으면 페이지 안의 프로그램은 실행되지 않는다
    }).catch(e => { if (e?.code === 'cancelled' || signal?.aborted) throw { code: 'cancelled' }; return { state: 'fail', say: e?.say } });
    if (v.state !== 'fail') { if (CACHE.size > 120) CACHE.clear(); CACHE.set(url, { at: Date.now(), v }) } return v;
  }
  const words = n => { const out = [], w = n.ownerDocument.createTreeWalker(n, 4); for (let t; t = w.nextNode();) if (!t.parentElement.closest('script,style,noscript,title') && t.data.trim()) out.push(t.data.trim()); return out.join(' ').replace(/\s+/g, ' ') };
  function product(doc) {
    const walk = n => { if (Array.isArray(n)) { for (const x of n) { const r = walk(x); if (r) return r } } else if (n && typeof n === 'object') { const k = n['@type']; if (k === 'Product' || k === 'ProductGroup' || Array.isArray(k) && k.includes('Product')) return n; for (const x of Object.values(n)) if (x && typeof x === 'object') { const r = walk(x); if (r) return r } } return null };
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) try { const r = walk(JSON.parse(s.textContent)); if (r) return r } catch {} return {};
  }
  async function readPage(url, signal) {
    const p = await open(url, signal); if (p.state !== 'ok') return { url, state: p.state };
    if (new URL(p.final).pathname.length < 2 && new URL(url).pathname.length > 2) return { url, state: 'dead' }; // 상품이 사라지면 첫 화면으로 보내는 사이트
    const meta = {}; for (const m of p.doc.querySelectorAll('meta')) { const n = (m.getAttribute('property') || m.getAttribute('name') || m.getAttribute('itemprop') || '').toLowerCase(), c = m.getAttribute('content'); if (n && c && !(n in meta)) meta[n] = c.trim() }
    const data = product(p.doc), title = String(data.name || meta['og:title'] || p.doc.title).trim();
    if (/404|찾을 수 없|존재하지 않|삭제된|not found|판매.{0,4}종료된 상품/i.test(title)) return { url, state: 'dead' };
    let offer = first(data.offers) || {}; offer = first(offer.offers) || offer;
    let currency = String(offer.priceCurrency || meta['product:price:currency'] || meta['og:price:currency'] || '').toUpperCase(), price = amount(offer.price || offer.lowPrice || meta['product:sale_price:amount'] || meta['product:price:amount'] || meta['og:price:amount'] || '', currency);
    const text = words(p.doc.body), head = title.split(/\s[|\-–]\s|\s{2,}/)[0].slice(0, 40), at = head ? Math.max(text.toLowerCase().indexOf(head.toLowerCase()), 0) : 0, near = text.slice(at, at + 1500);
    if (!price) [price, currency] = sale(near.slice(0, 350));
    const stock = `${offer.availability || ''} ${meta['product:availability'] || ''} ${meta['og:availability'] || ''}`.toLowerCase();
    const gone = /outofstock|out of stock|soldout|oos|discontinued/.test(stock) || !/in ?stock/.test(stock) && /품절|sold ?out|판매완료/i.test(near.slice(0, 700)) && !/구매하기|바로 ?구매|buy now/i.test(text);
    let image = first(data.image) || meta['og:image'] || ''; image = typeof image === 'object' ? image.url || '' : String(image);
    return { url, final: p.final, state: 'ok', title: title.slice(0, 160), price, currency: currency || 'KRW', image: image ? join(image, p.final) : '', sku: String(data.sku || data.mpn || '').slice(0, 40), soldout: gone, text: `${String(meta['og:description'] || data.description || '').slice(0, 300)} ${near}`.slice(0, 1800) };
  }
  async function readShop([name, address, shape, used], query, signal) {
    const p = await open(address + encodeURIComponent(query), signal); if (p.state !== 'ok') return { store: name, state: p.state, items: [] };
    const items = [], seen = new Set();
    for (const a of p.doc.querySelectorAll('a[href]')) {
      const target = join(a.getAttribute('href'), p.final).split(/[?#]/)[0]; if (!shape.test(target) || new URL(target).host !== new URL(p.final).host || seen.has(target)) continue;
      const w = words(a), pic = [...a.querySelectorAll('img')], alt = (pic.map(i => i.getAttribute('alt') || '').find(Boolean) || '').replace(/[_\s]*(상품)?[_\s]*(이미지|image)$/, '').trim();
      const src = pic.map(i => i.getAttribute('src') || i.getAttribute('data-src') || (i.getAttribute('srcset') || '').split(' ')[0]).find(s => s && !s.startsWith('data:')) || '';
      const label = alt.length > 4 ? alt : w.replace(/(관심|리뷰|거래)\s[\d,.만]+|[\d,]+원|\d+%|빠른배송.*/g, ' '); if (label.trim().length < 3) continue;
      const [price, currency] = sale(w); seen.add(target);
      items.push({ title: label.replace(/\s+/g, ' ').trim().slice(0, 160), url: target, price, currency: currency || 'KRW', image: src ? join(src, p.final) : '', store: name, used, soldout: /품절|sold ?out|판매완료|\bsold\b/i.test(w) });
    }
    return { store: name, state: 'ok', items: items.slice(0, 24) };
  }
  const image = async (url, signal) => { try { const r = await turn(() => post('/get', { url, kind: 'img' }, signal)); return r.headers.get('X-State') === 'ok' ? await small(await r.blob()) : null } catch { return null } };
  const LERR = { 401: '구글 렌즈(SerpApi) 키가 맞지 않아요.', 403: '구글 렌즈(SerpApi) 키가 맞지 않아요.', 429: '구글 렌즈 무료 검색을 이번 달에 다 썼어요.' };
  const lensGo = async (step, body, signal, raw) => { const k = lensKey(), h = k === 'server' ? {} : { 'X-Lens-Key': k }, r = raw ? await fetch(base + '/lens/' + step, { method: 'POST', signal, headers: { ...h, 'Content-Type': 'image/jpeg' }, body }) : await post('/lens/' + step, body, signal, h); if (!r.ok) throw { lens: LERR[r.status] || `구글 렌즈에 연결하지 못했어요. (${r.status})` }; return r.json() };
  async function lens(blob, signal) {
    const { id } = await lensGo('image', await shrink(blob), signal, true), items = [], seen = new Set(); let err = null;
    for (const kind of ['exact_matches', 'visual_matches']) {
      let L; try { L = (await lensGo(kind, { id }, signal)).items } catch (e) { if (e?.code === 'cancelled') throw e; err = e; continue }
      for (const m of L) {
        const url = String(m.link || ''); if (!url.startsWith('https://') || seen.has(url)) continue; seen.add(url);
        const [v, c] = sale(String((typeof m.price === 'object' ? m.price?.value : m.price) || '')); items.push({ title: String(m.title || '').slice(0, 200), store: String(m.source || '').slice(0, 60), url, price: v, currency: c || 'KRW', exact: kind === 'exact_matches', soldout: m.in_stock === false, thumb: String(m.thumbnail || '') });
      }
      if (items.filter(i => /\/(products?|goods|item)/i.test(i.url)).length >= 4) break; // 같은 사진이 실린 상품이 충분하면 검색 횟수를 아낀다
    }
    if (!items.length && err) throw err;
    await Promise.all(items.slice(0, 24).map(async i => { i.blob = /^https:\/\/(encrypted-tbn\d\.gstatic\.com|serpapi\.com)\//.test(i.thumb) ? await image(i.thumb, signal) : null })); return items.slice(0, 40).map(i => ({ ...i, image: i.thumb }));
  }
  return {
    search: (queries, signal) => Promise.all(SHOPS.map(async shop => { const found = new Map; let state = 'ok'; for (const q of queries.slice(0, 4)) { const r = await readShop(shop, q, signal); state = r.state; for (const i of r.items) if (!found.has(i.url)) found.set(i.url, i); if (found.size >= 30 || state !== 'ok') break } return { store: shop[0], state, items: [...found.values()].slice(0, 30) } })),
    pages: (urls, signal) => Promise.all(urls.slice(0, 40).map(u => readPage(u, signal).catch(e => { if (e?.code === 'cancelled') throw e; return { url: u, state: 'fail' } }))),
    alike: async (ids, signal) => (await readShop(['KREAM', 'https://kream.co.kr/products/image-search/', /\/products\/\d+$/, false], ids[0], signal)).items.map(i => ({ ...i, title: i.title.match(/(?:\(W\)\s)?[가-힣].*$/)?.[0] || i.title })),
    image, web, fx: exchange, get lens() { return lensKey() ? lens : null }, check: () => lensGo('check', {}),
  };
};
