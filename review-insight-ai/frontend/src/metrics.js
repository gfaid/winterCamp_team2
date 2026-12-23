// 화면·보고서·AI 제안이 함께 쓰는 집계 함수. 입력은 분석이 끝난 리뷰(r.a)와 유입 데이터다.
import { ASPECTS, CONCEPT, WISH } from './engine'
import { ymd } from './sample'

export const PERIODS = [['1', '오늘'], ['7', '최근 7일'], ['30', '최근 30일'], ['90', '최근 3개월'], ['180', '최근 6개월'], ['custom', '직접 설정']]
const shift = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)) }
const gap = (a, b) => { const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) }; return Math.round((f(b) - f(a)) / 864e5) }
export function range(period, custom) {
  let to = ymd(new Date()), from
  if (period === 'custom') { from = custom.from || shift(to, -29); to = custom.to || to; if (from > to) [from, to] = [to, from] }
  else from = shift(to, 1 - Number(period))
  const days = gap(from, to) + 1
  return { from, to, days, pTo: shift(from, -1), pFrom: shift(from, -days) }
}

export function makeView(data, rng, scope) {
  const products = data.products.filter(p => scope === 'all' || (scope === 'own' ? p.own : scope === 'comp' ? !p.own : p.id === scope))
  const ids = new Set(products.map(p => p.id)), byId = Object.fromEntries(data.products.map(p => [p.id, p]))
  const cut = (rows, a, b) => rows.filter(r => ids.has(r.productId) && r.date >= a && r.date <= b)
  return {
    products, byId, rng, all: data.reviews.filter(r => ids.has(r.productId)),
    reviews: cut(data.reviews, rng.from, rng.to), prev: cut(data.reviews, rng.pFrom, rng.pTo),
    traffic: cut(data.traffic, rng.from, rng.to), prevTraffic: cut(data.traffic, rng.pFrom, rng.pTo),
  }
}
export const sub = (view, pred) => {
  const ids = new Set(view.products.filter(pred).map(p => p.id)), f = rows => rows.filter(r => ids.has(r.productId))
  return { ...view, products: view.products.filter(pred), all: f(view.all), reviews: f(view.reviews), prev: f(view.prev), traffic: f(view.traffic), prevTraffic: f(view.prevTraffic) }
}

const sum = (rows, k) => rows.reduce((s, r) => s + (r[k] || 0), 0)
export function kpi(reviews, traffic) {
  const n = reviews.length, c = l => reviews.filter(r => r.a.l === l).length, rated = reviews.filter(r => r.rating)
  const views = traffic.length ? sum(traffic, 'views') : null
  const orders = traffic.length && traffic.some(t => t.orders != null) ? sum(traffic, 'orders') : null
  return {
    n, pos: n ? c('pos') / n : null, neg: n ? c('neg') / n : null, neu: n ? c('neu') / n : null,
    posN: c('pos'), negN: c('neg'), neuN: c('neu'),
    rating: rated.length ? sum(rated, 'rating') / rated.length : null,
    csat: n ? reviews.reduce((s, r) => s + r.a.s, 0) / n * 50 + 50 : null,
    views, orders, cvr: views && orders != null ? orders / views : null,
  }
}

export function trend(view) {
  const { from, to, days } = view.rng, size = days <= 45 ? 1 : days <= 200 ? 7 : 30, out = []
  for (let i = 0; i < days; i += size) out.push({ from: shift(from, i), to: shift(from, Math.min(i + size, days) - 1), r: [], t: [] })
  for (const r of view.reviews) out[Math.floor(gap(from, r.date) / size)]?.r.push(r)
  for (const t of view.traffic) out[Math.floor(gap(from, t.date) / size)]?.t.push(t)
  return out.map(b => { const k = kpi(b.r, b.t); return { label: b.from.slice(5).replace('-', '.'), full: b.from === b.to ? b.from : `${b.from} ~ ${b.to}`, count: k.n, pos: k.posN, neg: k.negN, neu: k.neuN, csat: k.csat == null ? null : +k.csat.toFixed(1), rating: k.rating == null ? null : +k.rating.toFixed(2), views: k.views, orders: k.orders, cvr: k.cvr == null ? null : +(k.cvr * 100).toFixed(2), rows: b.r } })
}
export function hourly(view) {
  const t = view.traffic.filter(t => t.hour != null), rv = view.reviews.filter(r => r.hour != null)
  return { hasTraffic: t.length > 0, hasReviewHour: rv.length > 0, rows: Array.from({ length: 24 }, (_, h) => { const x = t.filter(r => r.hour === h), v = sum(x, 'views'), o = sum(x, 'orders'); return { label: h + '시', h, views: t.length ? v : null, orders: t.length ? o : null, cvr: v ? +(o / v * 100).toFixed(2) : null, reviews: rv.filter(r => r.hour === h).length } }) }
}
const WD = ['일', '월', '화', '수', '목', '금', '토'], wd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getDay() }
export function weekly(view) {
  const b = WD.map(label => ({ label, views: 0, orders: 0, reviews: 0 }))
  for (const t of view.traffic) { const x = b[wd(t.date)]; x.views += t.views || 0; x.orders += t.orders || 0 }
  for (const r of view.reviews) b[wd(r.date)].reviews++
  return [1, 2, 3, 4, 5, 6, 0].map(i => ({ ...b[i], cvr: b[i].views ? +(b[i].orders / b[i].views * 100).toFixed(2) : null }))
}
export function heat(view) {
  const g = WD.map(() => Array.from({ length: 24 }, () => ({ v: 0, o: 0 })))
  for (const t of view.traffic) if (t.hour != null) { const c = g[wd(t.date)][t.hour]; c.v += t.views || 0; c.o += t.orders || 0 }
  return [1, 2, 3, 4, 5, 6, 0].map(i => ({ label: WD[i], cells: g[i].map(c => ({ ...c, cvr: c.v ? c.o / c.v : null })) }))
}
export const byProduct = view => view.products.map(p => { const f = r => r.productId === p.id; return { p, ...kpi(view.reviews.filter(f), view.traffic.filter(f)) } })
export const byBrand = view => [...new Set(view.products.map(p => p.brand))].map(b => { const s = sub(view, p => p.brand === b); return { brand: b, own: s.products.some(p => p.own), ...kpi(s.reviews, s.traffic) } })

export function aspects(reviews) {
  const m = Object.fromEntries(ASPECTS.map(a => [a.id, { id: a.id, label: a.label, pos: 0, neg: 0, posIds: [], negIds: [] }]))
  for (const r of reviews) {
    const v = {}
    for (const c of r.a.cl) for (const [a, s] of c.as) v[a] = (v[a] || 0) + s
    for (const a in v) if (v[a]) { const k = v[a] > 0 ? 'pos' : 'neg'; m[a][k]++; m[a][k + 'Ids'].push(r.id) }
  }
  return Object.values(m).map(x => ({ ...x, n: x.pos + x.neg, rate: x.pos + x.neg ? x.pos / (x.pos + x.neg) : null }))
}

const polOf = k => CONCEPT[k] ? CONCEPT[k].p : 1
// 주제 키워드(사전 기반) + 리뷰에서 자동으로 뽑은 단어
export function keywords(reviews) {
  const m = new Map(), get = (k, topic) => m.get(k) || m.set(k, { k, topic, n: 0, pos: 0, neg: 0, ids: [] }).get(k)
  for (const r of reviews) {
    const seen = new Set()
    for (const c of r.a.cl) for (const k of c.k) {
      if (CONCEPT[k]?.general || seen.has(k)) continue
      seen.add(k); const x = get(k, true); x.n++; x[polOf(k) > 0 ? 'pos' : 'neg']++; x.ids.push(r.id)
    }
    for (const w of r.a.n) {
      const c = r.a.cl.find(c => c.t.includes(w)), x = get('#' + w, false)
      x.n++; if (c?.p > 0) x.pos++; if (c?.p < 0) x.neg++; x.ids.push(r.id)
    }
  }
  return [...m.values()].filter(x => x.topic || x.n >= 3).map(x => ({ ...x, k: x.k.replace(/^#/, ''), pol: x.pos > x.neg ? 1 : x.neg > x.pos ? -1 : 0 })).sort((a, b) => b.n - a.n)
}
export function related(reviews, kw) {
  const base = new Set(kw.ids), total = reviews.length
  return keywords(reviews).filter(x => x.topic && x.k !== kw.k).map(x => { const co = x.ids.filter(i => base.has(i)).length; return { k: x.k, pol: x.pol, co, lift: co ? co / base.size / (x.n / total) : 0 } }).filter(x => x.co >= 2).sort((a, b) => b.lift * Math.sqrt(b.co) - a.lift * Math.sqrt(a.co)).slice(0, 8)
}
export const keyTrend = (view, k) => trend(view).map(b => ({ label: b.label, full: b.full, n: b.rows.filter(r => r.a.cl.some(c => c.k.includes(k) || c.t.includes(k))).length }))

// ── 신뢰 수준: 근거 리뷰 수와 전체 표본 수로만 판단한다
export const confidence = (n, total) => n >= 20 && total >= 100 ? '높음' : n >= 8 && total >= 30 ? '보통' : '낮음'
export const sample = n => n >= 100 ? { ok: true, label: '충분' } : n >= 30 ? { ok: true, label: '보통' } : { ok: false, label: '부족' }
const avg = rows => { const x = rows.filter(r => r.rating); return x.length ? sum(x, 'rating') / x.length : null }
const best = (rows, k) => rows.map(r => ({ r, c: r.a.cl.find(c => c.k.includes(k) || c.w === k) })).sort((a, b) => (b.r.likes || 0) - (a.r.likes || 0) || b.r.content.length - a.r.content.length)

export function issues(view) {
  const { reviews, prev } = view, total = reviews.length, out = []
  for (const k in CONCEPT) {
    const c = CONCEPT[k]; if (c.p > 0 || c.general) continue
    const has = r => r.a.cl.some(x => x.k.includes(k)), hit = reviews.filter(has); if (!hit.length) continue
    const share = hit.length / total, was = prev.length ? prev.filter(has).length / prev.length : null
    const a = avg(hit), b = avg(reviews.filter(r => !has(r))), drop = a != null && b != null ? b - a : null
    const rise = was != null && prev.length >= 20 && hit.length >= 5 ? (was ? share / was : null) : null
    const impact = (share >= .05 && (drop ?? 0) >= 1.2) || (c.sev === 3 && share >= .03) ? '높음' : share >= .02 || (c.sev === 3 && hit.length >= 3) ? '보통' : '낮음'
    const score = share * 100 * (1 + (drop ?? 1) / 2) * (c.sev / 2) * (rise > 1.4 ? 1.3 : 1)
    const cf = confidence(hit.length, total)
    const tier = cf === '낮음' ? (impact === '높음' ? '단기' : '중장기') : hit.length < 3 ? '중장기' : impact === '높음' && (c.sev === 3 || rise > 1.4) ? '긴급' : impact !== '낮음' ? '단기' : '중장기'
    out.push({ k, cat: c.cat, area: c.a, fix: c.fix, n: hit.length, share, was, rise, drop, avg: a, impact, tier, score, conf: confidence(hit.length, total), ids: hit.map(r => r.id), top: best(hit, k).slice(0, 3).map(x => x.r) })
  }
  return out.sort((a, b) => b.score - a.score)
}
export function strengths(view) {
  const total = view.reviews.length, out = []
  for (const k in CONCEPT) {
    const c = CONCEPT[k]; if (c.p < 0 || c.general) continue
    const hit = view.reviews.filter(r => r.a.cl.some(x => x.k.includes(k))); if (!hit.length) continue
    out.push({ k, area: c.a, n: hit.length, share: hit.length / total, avg: avg(hit), conf: confidence(hit.length, total), ids: hit.map(r => r.id), top: best(hit, k).slice(0, 3).map(x => x.r) })
  }
  return out.sort((a, b) => b.n - a.n)
}
export function wishes(view) {
  const total = view.reviews.length, m = {}
  for (const r of view.reviews) for (const c of r.a.cl) if (c.w) (m[c.w] ||= new Set()).add(r)
  return Object.entries(m).map(([k, s]) => { const hit = [...s]; return { k, type: WISH[k]?.t || 'feature', idea: WISH[k]?.idea, n: hit.length, share: hit.length / total, conf: confidence(hit.length, total), ids: hit.map(r => r.id), top: best(hit, k).slice(0, 3).map(x => x.r) } }).sort((a, b) => b.n - a.n)
}
export const CATS = [['urgent', '즉시 개선이 필요한 문제'], ['quality', '품질 개선이 필요한 문제'], ['feature', '기능 추가 요청'], ['design', '디자인 개선 요청'], ['price', '가격 및 구성 관련 의견'], ['new', '신제품 개발 아이디어']]
export function feedback(view) {
  const I = issues(view), W = wishes(view)
  return CATS.map(([id, label]) => ({ id, label, items: [...I.filter(i => i.cat === id), ...W.filter(w => w.type === id).map(w => ({ ...w, wish: true, impact: w.share >= .05 ? '높음' : w.share >= .015 ? '보통' : '낮음', tier: '중장기', drop: null }))] }))
}

// 유사 리뷰 그룹화: 부정 문장의 글자 2-gram 유사도(Dice)로 묶는다
export function clusters(reviews, max = 500) {
  const items = reviews.filter(r => r.a.l !== 'pos').flatMap(r => r.a.cl.filter(c => c.p < 0).map(c => ({ r, t: c.t }))).slice(0, max)
  const g = t => { const s = t.replace(/^다만 /, '').replace(/[^가-힣a-zA-Z0-9]/g, ''), o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o }
  const out = []
  for (const it of items) {
    const a = g(it.t); if (a.size < 4) continue
    let bestC = null, bs = .45
    for (const c of out) { let n = 0; for (const x of a) if (c.g.has(x)) n++; const s = 2 * n / (a.size + c.g.size); if (s > bs) { bs = s; bestC = c } }
    if (bestC) bestC.items.push(it); else out.push({ g: a, items: [it] })
  }
  return out.filter(c => c.items.length >= 3).sort((a, b) => b.items.length - a.items.length).slice(0, 8).map(c => ({ text: c.items[0].t.replace(/^다만 /, ''), n: new Set(c.items.map(i => i.r.id)).size, ids: [...new Set(c.items.map(i => i.r.id))] }))
}

// 자사 vs 경쟁사: 특성별 긍정 비율 차이를 두 비율 z 검정으로 확인
export function versus(own, comp) {
  const A = aspects(own), B = aspects(comp)
  return A.map((a, i) => {
    const b = B[i]; if (a.n < 5 || b.n < 5) return { id: a.id, label: a.label, a, b, diff: null, verdict: '표본 부족' }
    const diff = a.rate - b.rate, p = (a.pos + b.pos) / (a.n + b.n), se = Math.sqrt(p * (1 - p) * (1 / a.n + 1 / b.n)), z = se ? diff / se : 0
    return { id: a.id, label: a.label, a, b, diff, z, verdict: Math.abs(z) < 1.96 ? '차이 불분명' : diff > 0 ? '자사 우수' : '자사 부족' }
  })
}
const SEG = ['건성', '지성', '복합성', '민감성', '10대', '20대', '30대', '40대', '50대', '선물', '여행', '아이', '엄마']
export const segments = reviews => SEG.map(k => ({ k, n: reviews.filter(r => r.content.includes(k)).length })).filter(x => x.n).sort((a, b) => b.n - a.n)

export const F = {
  n: v => v == null ? '–' : Math.round(v).toLocaleString('ko-KR'), pct: (v, d = 1) => v == null ? '–' : (v * 100).toFixed(d) + '%',
  star: v => v == null ? '–' : v.toFixed(2), one: v => v == null ? '–' : v.toFixed(1), won: v => v ? Number(v).toLocaleString('ko-KR') + '원' : '–',
}
