// 저장소. 화면은 이 인터페이스만 사용한다: Sample(가상) / Artifact(Claude 게시 버전) / Http(FastAPI 서버)
import { analyze, maskPII, hashAuthor, dupKey } from './engine'
import { autoMap, parseDate, parseRating, num, isOwn, downloadBlob } from './io'
import { makeSample } from './sample'

const uid = p => p + '-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')
const key = s => String(s || '').replace(/\s+/g, '').toLowerCase()
const withA = r => { const a = r.a || analyze(r.content, r.rating); return r.o ? { ...r, a: { ...a, l: r.o, s: r.o === 'pos' ? .7 : r.o === 'neg' ? -.7 : 0, ai: true, x: false, conf: .9 } } : { ...r, a } }

class Base {
  data = { products: [], reviews: [], traffic: [], insights: {} }
  subs = new Set(); ready = false; canWrite = true; note = ''; user = null; aiReady = null
  on(f) { this.subs.add(f); return () => this.subs.delete(f) }
  emit() { this.data = { ...this.data }; this.subs.forEach(f => f()) }
  async download(name, blob) { downloadBlob(name, blob) }
  async ai() { throw Error('이 화면에서는 AI를 사용할 수 없습니다.') }

  // ── 업로드 행 → 저장 형태 (Artifact 용. 서버 버전은 Pandas가 같은 일을 한다)
  async prepare(kind, table, map, opt) {
    const g = (r, k) => map[k] ? r[map[k]] : '', res = { total: table.rows.length, added: 0, dup: 0, errors: [], created: [], masked: 0 }
    const byName = new Map(this.data.products.map(p => [key(p.name), p])), newP = [], rows = []
    const product = (r, name) => {
      let p = byName.get(key(name))
      if (!p) { p = { id: uid('p'), name: String(name).trim().slice(0, 120), brand: String(g(r, 'brand') || '').trim().slice(0, 80) || '브랜드 미입력', maker: '', category: '', channels: [], price: null, url: '', image: '', own: isOwn(g(r, 'kind'), opt.own) }; byName.set(key(name), p); newP.push(p); res.created.push(p.name) }
      return p
    }
    const fail = (i, why) => res.errors.push({ row: i + 2, why })
    if (kind === 'products') table.rows.forEach((r, i) => {
      const name = String(g(r, 'name')).trim(), brand = String(g(r, 'brand')).trim()
      if (!name || !brand) return fail(i, '제품명 또는 브랜드명이 비어 있음')
      if (byName.has(key(name))) return res.dup++
      const url = String(g(r, 'url')).trim(), p = { id: uid('p'), name: name.slice(0, 120), brand: brand.slice(0, 80), maker: String(g(r, 'maker')).slice(0, 80), category: String(g(r, 'category')).slice(0, 60), channels: String(g(r, 'channels')).split(/[;,|]/).map(s => s.trim()).filter(Boolean), price: num(g(r, 'price')), url: /^https?:\/\//.test(url) ? url : '', image: '', own: isOwn(g(r, 'kind'), opt.own) }
      byName.set(key(name), p); newP.push(p); res.added++
    })
    if (kind === 'reviews') {
      const seen = new Set(this.data.reviews.map(dupKey)), salt = await this.salt()
      for (let i = 0; i < table.rows.length; i++) {
        const r = table.rows[i], raw = String(g(r, 'content')).trim(), name = String(g(r, 'product')).trim(), d = parseDate(g(r, 'date'))
        if (!name) { fail(i, '제품명이 비어 있음'); continue } if (!raw) { fail(i, '리뷰 내용이 비어 있음'); continue } if (!d) { fail(i, `작성일을 읽을 수 없음: ${String(g(r, 'date')).slice(0, 20) || '빈 값'}`); continue }
        const rv = g(r, 'rating'), rating = parseRating(rv); if (String(rv).trim() && rating == null) { fail(i, `별점은 1~5여야 함: ${String(rv).slice(0, 10)}`); continue }
        const content = maskPII(raw).slice(0, 4000); if (content !== raw.slice(0, 4000)) res.masked++
        const x = { id: uid('r'), productId: product(r, name).id, date: d.date, hour: d.hour, content, rating, option: String(g(r, 'option')).slice(0, 100), author: await hashAuthor(String(g(r, 'author')).trim(), salt), channel: String(g(r, 'channel')).trim().slice(0, 60), likes: num(g(r, 'likes')) || 0, source: opt.file }
        const k = dupKey(x); if (seen.has(k)) { res.dup++; continue } seen.add(k); rows.push(x); res.added++
      }
    }
    if (kind === 'traffic') {
      const idx = new Set(this.data.traffic.map(t => [t.productId, t.date, t.hour ?? ''].join('|')))
      table.rows.forEach((r, i) => {
        const name = String(g(r, 'product')).trim(), d = parseDate(g(r, 'date')), views = num(g(r, 'views')), orders = num(g(r, 'orders')), h = String(g(r, 'hour')).trim()
        if (!name) return fail(i, '제품명이 비어 있음'); if (!d) return fail(i, '날짜를 읽을 수 없음'); if (views == null || views < 0) return fail(i, '조회수가 숫자가 아님')
        if (orders != null && (orders < 0 || orders > views)) return fail(i, '구매 건수가 조회수보다 많거나 음수임')
        const hour = h === '' ? d.hour : num(h.replace('시', '')); if (hour != null && !(hour >= 0 && hour <= 23)) return fail(i, '시간은 0~23이어야 함')
        const x = { productId: product(r, name).id, date: d.date, hour: hour ?? null, views, orders }, k = [x.productId, x.date, x.hour ?? ''].join('|')
        if (idx.has(k)) return res.dup++; idx.add(k); rows.push(x); res.added++
      })
    }
    return { res, newP, rows }
  }
}

export class SampleStore extends Base {
  kind = 'sample'; ready = true
  constructor() { super(); this.data = { ...makeSample(), insights: {} } }
  async saveProduct(p) { this.data.products = this.data.products.map(x => x.id === p.id ? p : x); this.emit() }
  async deleteProduct(id) { const f = r => r.productId !== id; this.data.products = this.data.products.filter(p => p.id !== id); this.data.reviews = this.data.reviews.filter(f); this.data.traffic = this.data.traffic.filter(f); this.emit() }
  async deleteReviews(ids) { const s = new Set(ids); this.data.reviews = this.data.reviews.filter(r => !s.has(r.id)); this.emit() }
  async relabel(map) { this.data.reviews = this.data.reviews.map(r => map[r.id] ? withA({ ...r, o: map[r.id] }) : r); this.emit() }
  async saveInsight(k, v) { this.data.insights = { ...this.data.insights, [k]: v }; this.emit() }
  reset() { this.data = { ...makeSample(), insights: {} }; this.emit() }
}

const use = async n => { try { return await window.claude?.use?.(n) ?? null } catch { return null } }
export class ArtifactStore extends Base {
  kind = 'artifact'; chunks = {}; cache = new Map(); got = {}
  async init() {
    const db = await use('db')
    if (!db) { this.memory = true; this.ready = true; this.note = '저장소에 연결되지 않았습니다. 지금 올린 데이터는 이 창을 닫으면 사라집니다.'; this.raw = { products: {}, reviews: {}, traffic: {}, insights: {}, settings: {} }; this.build(); return }
    this.db = db; this.raw = { products: {}, reviews: {}, traffic: {}, insights: {}, settings: {} }
    use('user').then(async u => { if (!u) return; const w = await u.can('data.write'); this.canWrite = w !== false; this.owner = await u.isOwner(); this.emit() })
    const slow = setTimeout(() => { if (!this.ready) { this.note = '저장소 응답이 늦어지고 있습니다. 연결되면 자동으로 표시됩니다.'; this.emit() } }, 10000)
    for (const c of Object.keys(this.raw)) db.collection(c).onSnapshot(s => {
      this.raw[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()]))
      if (!s.metadata.fromCache) this.got[c] = 1
      if (Object.keys(this.got).length === 5) { clearTimeout(slow); this.ready = true; this.note = '' }
      this.build()
    }, () => { clearTimeout(slow); this.ready = true; this.canWrite = false; this.note = '저장소 연결이 끊겼습니다. 페이지를 새로 고쳐 주세요.'; this.emit() })
  }
  build() {
    const R = this.raw, reviews = []
    for (const d of Object.values(R.reviews)) for (const r of d.items || []) {
      const h = r.id + (r.o || ''); if (!this.cache.has(h)) this.cache.set(h, withA(r)); reviews.push(this.cache.get(h))
    }
    this.data = { products: Object.entries(R.products).map(([id, p]) => ({ ...p, id })).sort((a, b) => (a.at || 0) - (b.at || 0)), reviews, traffic: Object.values(R.traffic).flatMap(d => (d.items || []).map(([productId, date, hour, views, orders]) => ({ productId, date, hour, views, orders }))), insights: R.insights }
    this.subs.forEach(f => f())
  }
  async put(c, id, v) { if (!this.memory) await this.db.doc(`${c}/${id}`).set(v); this.raw = { ...this.raw, [c]: { ...this.raw[c], [id]: v } } }
  async del(c, id) { if (!this.memory) await this.db.doc(`${c}/${id}`).delete(); const o = { ...this.raw[c] }; delete o[id]; this.raw = { ...this.raw, [c]: o } }
  async salt() { let s = this.raw.settings.main?.salt; if (!s) { s = uid('k'); await this.put('settings', 'main', { ...this.raw.settings.main, salt: s }) } return s }
  async saveProduct(p) { const { id = uid('p'), ...v } = p; await this.put('products', id, { at: Date.now(), ...v }); this.build() }
  async rewrite(c, f) { for (const [id, d] of Object.entries(this.raw[c])) { const items = f(d.items); if (items === d.items) continue; items.length ? await this.put(c, id, { items }) : await this.del(c, id) } }
  async deleteProduct(pid) { const cut = g => items => items.some(r => g(r) === pid) ? items.filter(r => g(r) !== pid) : items; await this.rewrite('reviews', cut(r => r.productId)); await this.rewrite('traffic', cut(r => r[0])); await this.del('products', pid); this.build() }
  async deleteReviews(ids) { const s = new Set(ids); await this.rewrite('reviews', it => it.some(r => s.has(r.id)) ? it.filter(r => !s.has(r.id)) : it); this.build() }
  async relabel(m) { await this.rewrite('reviews', it => it.some(r => m[r.id]) ? it.map(r => m[r.id] ? { ...r, o: m[r.id] } : r) : it); this.build() }
  async saveInsight(k, v) { await this.put('insights', k, v); this.build() }
  async upload(kind, file, table, map, opt) {
    const { res, newP, rows } = await this.prepare(kind, table, map, { ...opt, file: file.name })
    for (const { id, ...p } of newP) await this.put('products', id, { ...p, at: Date.now() })
    const items = kind === 'traffic' ? rows.map(t => [t.productId, t.date, t.hour, t.views, t.orders]) : rows, enc = new TextEncoder()
    let cur = [], size = 0; const flush = async () => { if (cur.length) await this.put(kind, uid('c'), { items: cur }); cur = []; size = 0 }
    if (kind !== 'products') { for (const it of items) { const n = enc.encode(JSON.stringify(it)).length + 1; if (size + n > 200000) await flush(); cur.push(it); size += n } await flush() }
    this.build(); return res
  }
  async download(name, blob) { const d = await use('downloads'); if (!d) return downloadBlob(name, blob); try { await d.save({ filename: name, data: blob }) } catch (e) { if (e.code !== 'declined') throw Error('파일을 저장하지 못했습니다. ' + (e.message || '')) } }
  async ai(prompt, onText) {
    const s = await use('sample'); if (!s) throw Error('이 화면에서는 AI를 사용할 수 없습니다. Claude에 로그인한 상태로 열어 주세요.')
    try { return await s.json(prompt, { cache: false, modelTier: 'default' }) } catch (e) { throw Error({ not_granted: 'AI 사용이 허용되지 않았습니다.', rate_limited: '요청이 많습니다. 잠시 후 다시 시도해 주세요.' }[e.code] || 'AI 응답을 받지 못했습니다. 다시 시도해 주세요.') }
  }
}

export class HttpStore extends Base {
  kind = 'server'; canWrite = false
  async call(path, o = {}) {
    const r = await fetch('/api' + path, { credentials: 'same-origin', ...o, headers: o.body && !(o.body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined })
    if (r.status === 401 && this.user) { this.user = null; this.emit() }
    const j = r.status === 204 ? null : await r.json().catch(() => null)
    if (!r.ok) throw Error(typeof j?.detail === 'string' ? j.detail : '입력값을 확인해 주세요.')
    return j
  }
  post = (p, b, method = 'POST') => this.call(p, { method, body: JSON.stringify(b) })
  async init() { try { await this.setUser(await this.call('/auth/me')) } catch { this.ready = true; this.emit() } }
  async setUser(u) { this.user = u; this.canWrite = u.role === 'admin'; await this.load() }
  async load() {
    const d = await this.call('/workspace')
    this.data = { products: d.products, insights: d.insights, reviews: d.reviews.map(withA), traffic: d.traffic.map(([productId, date, hour, views, orders]) => ({ productId, date, hour, views, orders })) }
    this.ready = true; this.subs.forEach(f => f())
  }
  async login(b) { await this.setUser(await this.post('/auth/login', b)) }
  async signup(b) { await this.setUser(await this.post('/auth/signup', b)) }
  async logout() { await this.post('/auth/logout', {}); this.user = null; this.data = { products: [], reviews: [], traffic: [], insights: {} }; this.emit() }
  async saveProduct({ id, ...p }) { await this.post('/products' + (id ? '/' + id : ''), p, id ? 'PUT' : 'POST'); await this.load() }
  async deleteProduct(id) { await this.call('/products/' + id, { method: 'DELETE' }); await this.load() }
  async deleteReviews(ids) { await this.post('/reviews/delete', { ids }); await this.load() }
  async relabel(labels) { await this.post('/reviews/labels', { labels }); await this.load() }
  async saveInsight(k, v) { await this.post('/insights/' + k, v, 'PUT'); await this.load() }
  async upload(kind, file, _t, map, opt) { const f = new FormData(); f.append('file', file); f.append('mapping', JSON.stringify(map)); f.append('own', String(opt.own)); const r = await this.call('/uploads/' + kind, { method: 'POST', body: f }); await this.load(); return r }
  async ai(prompt) { const { text } = await this.post('/ai/generate', { prompt }); const m = text.match(/[[{][\s\S]*[\]}]/); try { return JSON.parse(m[0]) } catch { throw Error('AI 응답 형식을 읽지 못했습니다. 다시 시도해 주세요.') } }
}
export { autoMap }
