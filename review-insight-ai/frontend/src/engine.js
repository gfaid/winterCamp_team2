// 한국어 리뷰 분석 엔진 (규칙 기반). backend/app/nlp.py 와 같은 사전·같은 알고리즘을 쓴다.
import LEX from '../../shared/lexicon.json'

export const ASPECTS = LEX.aspects
export const CONCEPT = Object.fromEntries(LEX.concepts.map(c => [c.k, c]))
export const WISH = Object.fromEntries(LEX.wishes.map(w => [w.k, w]))
const WISH_RE = new RegExp(LEX.wishPattern)
const SPLIT_RE = new RegExp(LEX.splitPattern, 'g')
const NEG_AFTER = new RegExp(LEX.negAfter)
const NEG_BEFORE = new RegExp(LEX.negBefore)
const STOP = new Set(LEX.stop)
// 긴 표현부터 찾아 "저자극"이 "자극"으로 잘못 잡히지 않게 한다.
const PATTERNS = LEX.concepts.flatMap((c, i) => c.m.map(m => ({ m, c, i }))).sort((a, b) => b.m.length - a.m.length || a.i - b.i)
const JOSA = /(으로|에서|에게|까지|부터|처럼|이나|이랑|하고|은|는|이|가|을|를|도|의|에|로|와|과|랑|만)$/

export const split = text => text.replace(/\s+/g, ' ').replace(SPLIT_RE, '$1\u0001').split(/[\u0001.!?\n~]+/).map(s => s.trim()).filter(s => s.length > 1)

function clause(text) {
  if (WISH_RE.test(text)) {
    const w = LEX.wishes.find(w => w.m.some(m => text.includes(m)))
    return { t: text, p: 0, k: [], as: [], w: w ? w.k : '기타 요청' }
  }
  let masked = text
  const hits = []
  for (const { m, c } of PATTERNS) {
    const at = masked.indexOf(m)
    if (at < 0) continue
    masked = masked.slice(0, at) + '\u0002'.repeat(m.length) + masked.slice(at + m.length)
    let p = c.p, k = c.k
    if ((m !== '별로' && NEG_AFTER.test(text.slice(at + m.length))) || (c.p > 0 && NEG_BEFORE.test(text.slice(0, at)))) {
      p = -p
      k = c.flip || (c.general ? (p > 0 ? '전반 만족' : '전반 불만') : null)
    }
    if (hits.some(h => h.c === c)) continue
    hits.push({ c, p, k })
  }
  const byWord = ASPECTS.filter(a => a.words.some(w => text.includes(w))).map(a => a.id)
  const as = {}
  for (const h of hits) {
    const ids = h.c.a ? [h.c.a] : byWord
    for (const a of ids) as[a] = (as[a] || 0) + h.p
  }
  const sum = hits.reduce((s, h) => s + h.p * (h.c.general ? 0.7 : 1), 0)
  return {
    t: text, p: Math.sign(Math.round(sum * 10)),
    s: sum, k: [...new Set(hits.map(h => h.k).filter(Boolean))],
    as: Object.entries(as).filter(([, v]) => v).map(([a, v]) => [a, Math.sign(v)]),
  }
}

const nouns = text => {
  const out = new Set()
  for (let w of text.split(/[^가-힣A-Za-z0-9]+/)) {
    if (w.length < 2) continue
    for (let i = 0; i < 2 && w.length > 2; i++) w = w.replace(JOSA, '')
    if (w.length < 2 || w.length > 6 || STOP.has(w) || /(요|다|니|서|면|고|게|지|데|은|한|던|며|네|해|려|듯|기|있|없|같|았|었|했|됐|아|어|습|워|운|할|될|된|인)$/.test(w) || /^\d+$/.test(w)) continue
    out.add(w)
  }
  return [...out]
}

export function analyze(content, rating) {
  const cl = split(content || '').map(clause)
  const scored = cl.filter(c => c.s)
  const sum = scored.reduce((s, c) => s + c.s, 0), abs = scored.reduce((s, c) => s + Math.abs(c.s), 0)
  const text = abs ? sum / (abs + 0.5) : null
  const star = rating >= 1 && rating <= 5 ? (rating - 3) / 2 : null
  const s = text == null ? (star ?? 0) : star == null ? text : 0.6 * text + 0.4 * star
  const l = s > 0.15 ? 'pos' : s < -0.15 ? 'neg' : 'neu'
  const conflict = text != null && star != null && text * star < -0.15
  const conf = text == null ? 0.4 : conflict ? 0.45 : Math.min(0.95, 0.6 + 0.1 * scored.length + (star != null && text * star > 0 ? 0.1 : 0))
  return { s: +s.toFixed(3), l, conf: +conf.toFixed(2), x: conflict, cl: cl.map(({ s, ...c }) => c), n: nouns(content || '') }
}

// 개인정보 비식별 처리
export const maskPII = t => String(t ?? '')
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[이메일]')
  .replace(/(?<!\d)\d{6}\s?-\s?[1-4]\d{6}(?!\d)/g, '[식별번호]')
  .replace(/(?<!\d)(?:\d{4}[- ]){3}\d{4}(?!\d)/g, '[카드번호]')
  .replace(/(?<!\d)01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?!\d)/g, '[전화번호]')
  .replace(/(?<!\d)0\d{1,2}[-. ]\d{3,4}[-. ]\d{4}(?!\d)/g, '[전화번호]')

export async function hashAuthor(raw, salt) {
  if (!raw) return ''
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + raw))
  return 'U-' + [...new Uint8Array(b)].slice(0, 5).map(x => x.toString(16).padStart(2, '0')).join('')
}
export const norm = t => String(t || '').toLowerCase().replace(/[^가-힣a-z0-9]/g, '')
// 작성자가 있으면 같은 제품·작성자·내용, 없으면 같은 제품·날짜·내용을 중복으로 본다.
export const dupKey = r => [r.productId, r.author || (r.date || '').slice(0, 10), norm(r.content)].join('|')
