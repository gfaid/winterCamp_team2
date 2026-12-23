// 보고서 내용 생성 → 화면, PDF, Excel이 같은 내용을 쓴다
import { kpi, byProduct, aspects, keywords, issues, strengths, wishes, versus, sample, sub, F } from './metrics'
import { index } from './ai'
import { toXlsx } from './io'

export function buildReport(view, prop, meta) {
  const own = sub(view, p => p.own), comp = sub(view, p => !p.own), K = kpi(view.reviews, view.traffic), s = sample(K.n)
  const P = byProduct(view), base = own.reviews.length ? own : view, I = issues(base).slice(0, 8), kw = keywords(view.reviews).filter(k => k.topic), V = versus(own.reviews, comp.reviews), ix = index(base)
  const who = own.reviews.length ? '자사 제품' : '선택한 제품'
  const S = []
  S.push({ h: '분석 개요', p: [`분석 기간은 ${view.rng.from}부터 ${view.rng.to}까지 ${view.rng.days}일이며, 제품 ${view.products.length}개의 리뷰 ${F.n(K.n)}건을 분석했습니다.`, `표본 수준은 "${s.label}"입니다.${s.ok ? '' : ' 30건 미만이므로 아래 내용은 확정된 결론이 아니라 참고용입니다.'}`, K.views == null ? '조회수와 구매 데이터는 수집되지 않아 전환율을 계산하지 않았습니다.' : `수집된 조회수는 ${F.n(K.views)}회, 구매는 ${F.n(K.orders)}건, 구매 전환율은 ${F.pct(K.cvr, 2)}입니다.`] })
  S.push({ h: '제품별 고객 만족도', p: ['만족도 점수는 리뷰 내용과 별점을 합쳐 0~100점으로 환산한 값입니다.'], t: { head: ['제품', '구분', '리뷰', '평균 별점', '만족도', '긍정', '부정'], rows: P.map(x => [x.p.name, x.p.own ? '자사' : '경쟁사', F.n(x.n), F.star(x.rating), F.one(x.csat), F.pct(x.pos), F.pct(x.neg)]) } })
  S.push({ h: '긍정 및 부정 리뷰 분석', p: [`긍정 ${F.n(K.posN)}건(${F.pct(K.pos)}), 중립 ${F.n(K.neuN)}건(${F.pct(K.neu)}), 부정 ${F.n(K.negN)}건(${F.pct(K.neg)})입니다.`], bars: aspects(view.reviews).filter(a => a.n).map(a => ({ label: a.label, pos: a.pos, neg: a.neg })) })
  S.push({ h: '주요 고객 불만 사항', p: [I.length ? `${who} 기준입니다. 영향도는 언급 비중과 별점 하락 폭으로 계산했습니다.` : '반복되는 불만이 발견되지 않았습니다.'], t: I.length ? { head: ['불만', '건수', '비중', '영향도', '신뢰', '대표 리뷰'], rows: I.map(i => [i.k, i.n, F.pct(i.share), i.impact, i.conf, i.top[0].content]), wide: 5 } : null })
  S.push({ h: '주요 키워드 분석', t: { head: ['긍정 키워드', '건수', '부정 키워드', '건수'], rows: Array.from({ length: 8 }, (_, i) => { const a = kw.filter(k => k.pol > 0)[i], b = kw.filter(k => k.pol < 0)[i]; return [a?.k || '', a?.n ?? '', b?.k || '', b?.n ?? ''] }).filter(r => r[0] || r[2]) } })
  S.push({ h: '경쟁사 비교', p: [own.reviews.length && comp.reviews.length ? '긍정 비율 차이가 통계적으로 뚜렷한 항목(95% 수준)만 우수·부족으로 표시했습니다.' : '자사와 경쟁사 리뷰가 모두 있어야 비교할 수 있습니다.'], t: own.reviews.length && comp.reviews.length ? { head: ['항목', '자사 긍정 비율', '경쟁사 긍정 비율', '판정'], rows: V.map(v => [v.label, `${F.pct(v.a.rate, 0)} (${v.a.n}건)`, `${F.pct(v.b.rate, 0)} (${v.b.n}건)`, v.verdict]) } : null })
  S.push({ h: '제품별 장단점', t: { head: ['제품', '장점', '단점'], rows: view.products.map(p => { const x = sub(view, q => q.id === p.id); return [p.name, strengths(x).slice(0, 3).map(s => `${s.k} ${s.n}건`).join(', ') || '데이터 부족', issues(x).slice(0, 3).map(s => `${s.k} ${s.n}건`).join(', ') || '데이터 부족'] }) } })
  const ev = x => ix[x.k] ? `${ix[x.k].n}건 · 영향도 ${ix[x.k].impact} · 신뢰 ${ix[x.k].conf}` : '리뷰 인용 근거만 있음'
  const order = { 긴급: 0, 단기: 1, 중장기: 2 }
  S.push({ h: '제품 품질 개선 제안', p: [prop.source === 'ai' ? 'AI(LLM)가 리뷰 근거로 작성한 제안입니다. 실행 전 담당자 검토가 필요합니다.' : '규칙 기반 엔진이 만든 초안입니다. 실행 전 담당자 검토가 필요합니다.'], t: { head: ['우선순위', '분야', '제안', '실행 내용', '근거'], rows: [...prop.improvements].sort((a, b) => order[a.tier] - order[b.tier]).map(x => [x.tier, x.area, x.title, x.detail, ev(x)]), wide: 3 } })
  S.push({ h: '신제품 개발 방향', t: prop.news.length ? { head: ['콘셉트', '미충족 수요', '예상 고객층', '차별화', '근거'], rows: prop.news.map(x => [x.title, x.need, x.target, x.diff, ev(x)]) } : null, p: prop.news.length ? [] : ['신제품으로 이어질 만한 고객 요청이 아직 부족합니다.'] })
  const g = V.filter(v => v.verdict === '자사 우수').map(v => v.label), b = V.filter(v => v.verdict === '자사 부족').map(v => v.label)
  S.push({ h: '최종 종합 의견', p: [prop.summary || `${who}의 대표 강점은 ${strengths(base).slice(0, 2).map(s => `"${s.k}"`).join(', ') || '아직 확인되지 않았고'}이며, 먼저 해결할 문제는 ${I.slice(0, 2).map(s => `"${s.k}"`).join(', ') || '발견되지 않았습니다'}입니다.`, g.length || b.length ? `경쟁사와 비교하면 ${g.length ? `${g.join(', ')}에서 앞서고` : '뚜렷하게 앞선 항목은 없고'}, ${b.length ? `${b.join(', ')}에서 뒤처집니다.` : '뚜렷하게 뒤처진 항목은 없습니다.'}` : '경쟁사와 뚜렷한 차이가 확인된 항목은 없습니다.'] })
  return { title: '제품 리뷰 인사이트 보고서', sub: `${meta.scope} · ${view.rng.from} ~ ${view.rng.to}`, sample: meta.sample, made: new Date().toLocaleString('ko-KR'), sections: S.map((x, i) => ({ ...x, h: `${i + 1}. ${x.h}` })) }
}

const b64 = b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }
let fonts
const loadFonts = () => fonts ||= Promise.all(['Regular', 'Bold'].map(async w => { const r = await fetch(new URL(`fonts/Report-${w}.ttf`, document.baseURI)); if (!r.ok) throw Error('보고서 글꼴을 불러오지 못했습니다.'); return b64(await r.arrayBuffer()) })).catch(e => { fonts = null; throw e })
export async function toPdf(rep) {
  const [{ jsPDF }, { default: autoTable }, [reg, bold]] = await Promise.all([import('jspdf'), import('jspdf-autotable'), loadFonts()])
  const d = new jsPDF({ unit: 'mm', format: 'a4' }), W = 210, M = 18, NAVY = [20, 34, 74]
  d.addFileToVFS('r.ttf', reg); d.addFont('r.ttf', 'K', 'normal'); d.addFileToVFS('b.ttf', bold); d.addFont('b.ttf', 'K', 'bold')
  const clean = s => String(s).replace(/[\u{10000}-\u{10ffff}\ufe0f\u200d]/gu, '')
  const text = (s, x, y, size, w = 'normal', c = [40, 46, 60], max = W - 2 * M) => { d.setFont('K', w).setFontSize(size).setTextColor(...c); const L = d.splitTextToSize(clean(s), max); d.text(L, x, y, { lineHeightFactor: 1.55 }); return L.length * size * .3528 * 1.55 }
  d.setFillColor(...NAVY).rect(0, 0, W, 62, 'F')
  text('REVIEW INSIGHT AI', M, 20, 10, 'bold', [185, 200, 255]); text(rep.title, M, 34, 22, 'bold', [255, 255, 255]); text(rep.sub, M, 45, 11, 'normal', [220, 226, 245]); text('작성 ' + rep.made, M, 53, 9, 'normal', [185, 195, 225])
  let y = 74
  if (rep.sample) { d.setFillColor(255, 243, 214).roundedRect(M, 67, W - 2 * M, 11, 2, 2, 'F'); text('샘플 데이터로 만든 예시 보고서입니다. 실제 고객·판매 실적이 아닙니다.', M + 4, 74, 9.5, 'bold', [122, 78, 0]); y = 90 }
  const room = h => { if (y + h > 276) { d.addPage(); y = 22 } }
  for (const s of rep.sections) {
    room(s.t || s.bars ? 42 : 24); text(s.h, M, y, 14, 'bold', NAVY); y += 8
    for (const p of s.p || []) { d.setFont('K', 'normal').setFontSize(10); const n = d.splitTextToSize(clean(p), W - 2 * M).length * 5.5; room(n); y += text(p, M, y, 10) + 1 }
    if (s.bars) { const mx = Math.max(1, ...s.bars.map(b => b.pos + b.neg)); y += 2; for (const b of s.bars) { room(8); text(b.label, M, y + 3.6, 9); const u = 98 / mx; d.setFillColor(36, 86, 230).rect(M + 30, y, b.pos * u, 4.6, 'F'); d.setFillColor(229, 72, 77).rect(M + 30 + b.pos * u + .4, y, b.neg * u, 4.6, 'F'); text(`긍정 ${b.pos} · 부정 ${b.neg}`, M + 33 + (b.pos + b.neg) * u, y + 3.6, 8.5, 'normal', [90, 98, 118]); y += 7.4 } y += 3 }
    if (s.t) { autoTable(d, { startY: y, margin: { left: M, right: M, top: 20, bottom: 20 }, head: [s.t.head], body: s.t.rows.map(r => r.map(clean)), theme: 'plain', styles: { font: 'K', fontSize: 8.8, cellPadding: 2, textColor: [40, 46, 60], lineColor: [222, 227, 238], lineWidth: { bottom: .2 }, overflow: 'linebreak', minCellWidth: 15 }, headStyles: { font: 'K', fontStyle: 'bold', fillColor: [238, 242, 253], textColor: NAVY }, columnStyles: s.t.wide ? { [s.t.wide]: { cellWidth: 68 } } : {}, rowPageBreak: 'avoid' }); y = d.lastAutoTable.finalY + 6 }
    y += 6
  }
  const n = d.getNumberOfPages(); for (let i = 1; i <= n; i++) { d.setPage(i); text(`${rep.sample ? '샘플 데이터 · ' : ''}REVIEW INSIGHT AI`, M, 288, 8, 'normal', [130, 138, 156]); d.text(`${i} / ${n}`, W - M, 288, { align: 'right' }) }
  return d.output('blob')
}
export function reportXlsx(rep, view) {
  const flag = rep.sample ? [['※ 샘플 데이터로 만든 예시입니다. 실제 고객·판매 실적이 아닙니다.']] : []
  const flat = rep.sections.flatMap(s => [[], [s.h], ...(s.p || []).map(p => [p]), ...(s.bars ? [['항목', '긍정', '부정'], ...s.bars.map(b => [b.label, b.pos, b.neg])] : []), ...(s.t ? [s.t.head, ...s.t.rows] : [])])
  const label = { pos: '긍정', neg: '부정', neu: '중립' }, safe = v => typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v
  const reviews = [['작성일', '제품명', '브랜드', '구분', '별점', '감성', '만족도', '주제', '요청', '리뷰 내용', '구매 옵션', '판매 채널', '작성자(비식별)', '좋아요', '출처'], ...view.reviews.map(r => { const p = view.byId[r.productId] || {}; return [r.date, p.name, p.brand, p.own ? '자사' : '경쟁사', r.rating, label[r.a.l], Math.round(r.a.s * 50 + 50), [...new Set(r.a.cl.flatMap(c => c.k))].join(', '), [...new Set(r.a.cl.map(c => c.w).filter(Boolean))].join(', '), r.content, r.option, r.channel, r.author, r.likes, r.source].map(safe) })]
  const P = [['제품', '브랜드', '구분', '리뷰 수', '평균 별점', '만족도', '긍정 비율', '부정 비율', '조회수', '구매 건수', '전환율'], ...byProduct(view).map(x => [x.p.name, x.p.brand, x.p.own ? '자사' : '경쟁사', x.n, x.rating, x.csat, x.pos, x.neg, x.views ?? '데이터 미수집', x.orders ?? '데이터 미수집', x.cvr ?? '데이터 미수집'])]
  const iw = sub(view, p => p.own).reviews.length ? sub(view, p => p.own) : view
  return toXlsx([
    { name: '보고서', freeze: false, rows: [[rep.title], [rep.sub], ['작성 ' + rep.made], ...flag, ...flat].map(r => r.map(safe)) },
    { name: '제품별 성과', rows: P, fmt: { 4: '0.00', 5: '0.0', 6: '0.0%', 7: '0.0%', 8: '#,##0', 9: '#,##0', 10: '0.00%' } },
    { name: '불만과 요청', rows: [['유형', '주제', '건수', '비중', '영향도', '우선순위', '신뢰 수준', '대표 리뷰'], ...issues(iw).map(i => ['불만', i.k, i.n, i.share, i.impact, i.tier, i.conf, i.top[0].content]), ...wishes(iw).map(w => ['요청', w.k, w.n, w.share, '', '', w.conf, w.top[0].content])].map(r => r.map(safe)), fmt: { 3: '0.0%' } },
    { name: '키워드', rows: [['키워드', '구분', '언급', '긍정', '부정'], ...keywords(view.reviews).slice(0, 200).map(k => [k.k, k.topic ? '주제' : '단어', k.n, k.pos, k.neg])] },
    { name: '분석 리뷰', rows: reviews },
  ])
}
