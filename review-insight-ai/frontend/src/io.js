// 파일 읽기, 열 자동 연결, 검증, 양식
import Papa from 'papaparse'
export const LIMIT = { bytes: 15 * 1024 * 1024, rows: 20000 }
export const FIELDS = {
  reviews: [['product', '제품명', 1, ['제품명', '상품명', '제품', '상품', 'product', 'productname']], ['content', '리뷰 내용', 1, ['리뷰내용', '리뷰', '내용', '후기', '본문', 'content', 'review', 'text']], ['date', '작성일', 1, ['작성일', '리뷰작성일', '날짜', '일시', '작성일시', '등록일', 'date', 'createdat']], ['rating', '별점', 0, ['별점', '평점', '점수', 'rating', 'score', 'star']], ['brand', '브랜드명', 0, ['브랜드명', '브랜드', 'brand']], ['option', '구매 옵션', 0, ['구매옵션', '옵션', 'option']], ['author', '작성자 식별값', 0, ['작성자', '작성자식별값', '작성자id', '아이디', '닉네임', 'author', 'user', 'userid']], ['channel', '판매 채널', 0, ['판매채널', '채널', '쇼핑몰', 'channel', 'mall']], ['likes', '좋아요·반응 수', 0, ['좋아요', '좋아요수', '반응수', '도움돼요', '추천수', 'likes']], ['kind', '자사/경쟁사 구분', 0, ['구분', '자사경쟁사구분', '자사구분', 'type']]],
  traffic: [['product', '제품명', 1, ['제품명', '상품명', '제품', '상품', 'product']], ['date', '날짜', 1, ['날짜', '일자', 'date']], ['hour', '시간(0~23)', 0, ['시간', '시간대', 'hour']], ['views', '조회수', 1, ['조회수', '조회', 'views', 'pageviews', 'pv']], ['orders', '구매 건수', 0, ['구매건수', '구매', '주문수', '주문건수', 'orders', 'purchases']]],
  products: [['name', '제품명', 1, ['제품명', '상품명', 'name', 'product']], ['brand', '브랜드명', 1, ['브랜드명', '브랜드', 'brand']], ['maker', '제조사명', 0, ['제조사명', '제조사', 'maker', 'manufacturer']], ['category', '카테고리', 0, ['카테고리', '제품카테고리', '분류', 'category']], ['channels', '판매 채널', 0, ['판매채널', '채널', 'channel', 'channels']], ['price', '가격', 0, ['가격', '제품가격', '판매가', 'price']], ['url', '제품 URL', 0, ['url', '제품url', '링크', 'link']], ['kind', '자사/경쟁사 구분', 0, ['구분', '자사경쟁사구분', 'type']]],
}
export const EXAMPLE = {
  reviews: [['수분 장벽 크림', '모아베르', '2026-11-02 21:10', 5, '촉촉하고 순해요. 리필도 나오면 좋겠어요', '50ml', 'user_001', '자사몰', 3, '자사'], ['세라 베리어 크림', '클리온랩', '2026-11-03', 2, '향이 너무 강하고 가격이 부담돼요', '50ml', 'user_002', '오픈마켓 A', 0, '경쟁사']],
  traffic: [['수분 장벽 크림', '2026-11-02', 21, 182, 7], ['수분 장벽 크림', '2026-11-02', 22, 164, 6]],
  products: [['수분 장벽 크림', '모아베르', '모아베르코스메틱', '크림', '자사몰; 오픈마켓 A', 28000, 'https://example.com/item/1', '자사']],
}
const HEAD = { reviews: ['product', 'brand', 'date', 'rating', 'content', 'option', 'author', 'channel', 'likes', 'kind'], traffic: ['product', 'date', 'hour', 'views', 'orders'], products: ['name', 'brand', 'maker', 'category', 'channels', 'price', 'url', 'kind'] }
export const templateRows = kind => [HEAD[kind].map(k => FIELDS[kind].find(f => f[0] === k)[1]), ...EXAMPLE[kind]]
const clean = s => String(s ?? '').toLowerCase().replace(/[\s_()/·.-]/g, '')
export function autoMap(kind, headers) {
  const used = new Set(), out = {}
  for (const exact of [true, false]) for (const [key, , , names] of FIELDS[kind]) {
    if (out[key]) continue
    const h = headers.find(h => !used.has(h) && names.some(n => exact ? clean(h) === n : n.length > 2 && clean(h).includes(n)))
    if (h) { out[key] = h; used.add(h) }
  }
  return out
}
const cell = v => { if (v == null) return ''; if (v instanceof Date) { const p = n => String(n).padStart(2, '0'); const t = `${v.getUTCFullYear()}-${p(v.getUTCMonth() + 1)}-${p(v.getUTCDate())}`; return v.getUTCHours() || v.getUTCMinutes() ? `${t} ${p(v.getUTCHours())}:${p(v.getUTCMinutes())}` : t } if (typeof v === 'object') return v.text ?? v.result ?? (v.richText ? v.richText.map(x => x.text).join('') : ''); return v }
export async function readTable(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  if (!['csv', 'xlsx'].includes(ext)) throw Error('CSV 또는 XLSX 파일만 올릴 수 있습니다. .xls 파일은 Excel에서 .xlsx로 다시 저장해 주세요.')
  if (file.size > LIMIT.bytes) throw Error('파일이 15MB를 넘습니다. 기간을 나눠서 올려 주세요.')
  if (!file.size) throw Error('빈 파일입니다.')
  const buf = await file.arrayBuffer(); let grid
  if (ext === 'xlsx') {
    const sig = new Uint8Array(buf.slice(0, 2)); if (sig[0] !== 0x50 || sig[1] !== 0x4b) throw Error('올바른 XLSX 파일이 아닙니다.')
    const X = (await import('exceljs')).default, wb = new X.Workbook(); await wb.xlsx.load(buf)
    const ws = wb.worksheets.find(w => w.actualRowCount > 1) || wb.worksheets[0]; if (!ws) throw Error('시트를 찾지 못했습니다.')
    grid = []; ws.eachRow(r => { const a = []; for (let i = 1; i <= ws.columnCount; i++) a.push(cell(r.getCell(i).value)); grid.push(a) })
  } else {
    let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { text = new TextDecoder('euc-kr').decode(buf) }
    grid = Papa.parse(text.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' }).data
  }
  if (grid.length < 2) throw Error('첫 행은 열 이름, 둘째 행부터 데이터가 있어야 합니다.')
  if (grid.length - 1 > LIMIT.rows) throw Error(`한 번에 ${LIMIT.rows.toLocaleString()}행까지 올릴 수 있습니다.`)
  const headers = grid[0].map((h, i) => String(h).trim() || `열 ${i + 1}`)
  return { headers, rows: grid.slice(1).map(r => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? '']))) }
}
export function parseDate(v) {
  const s = String(v ?? '').trim()
  let m = s.match(/^(\d{4})\s?[-./년]\s?(\d{1,2})\s?[-./월]\s?(\d{1,2})\s?일?(?:[ T.]*(오전|오후)?\s?(\d{1,2})[:시]\s?(\d{0,2}))?/) || s.match(/^(\d{4})(\d{2})(\d{2})()()()$/)
  if (!m) return null
  const [, y, mo, d, ap, hh] = m, dt = new Date(+y, mo - 1, +d)
  if (dt.getMonth() !== mo - 1 || dt.getDate() !== +d || +y < 2000) return null
  let hour = hh ? +hh : null; if (hour != null) { if (ap === '오후' && hour < 12) hour += 12; if (ap === '오전' && hour === 12) hour = 0; if (hour > 23) hour = null }
  return { date: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, hour }
}
export const num = v => { const s = String(v ?? '').replace(/[, 원점건회개]/g, ''); return s === '' || isNaN(+s) ? null : +s }
export const parseRating = v => { const s = String(v ?? '').trim(); const stars = (s.match(/★/g) || []).length; const n = stars || num(s.split('/')[0]); return n != null && n >= 1 && n <= 5 ? n : null }
export const isOwn = (v, dflt) => { const s = String(v ?? '').trim(); return !s ? dflt : !/경쟁|타사|comp/i.test(s) }
export function downloadBlob(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
export async function toXlsx(sheets) {
  const X = (await import('exceljs')).default, wb = new X.Workbook(); wb.creator = 'REVIEW INSIGHT AI'; wb.created = new Date()
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31), { views: [{ state: s.freeze === false ? 'normal' : 'frozen', ySplit: s.freeze === false ? 0 : 1 }] })
    s.rows.forEach((r, i) => { const row = ws.addRow(r); row.alignment = { vertical: 'top', wrapText: true }; if (i === 0 && s.freeze !== false) row.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF14224A' } } }) })
    ws.columns.forEach((c, i) => { let w = 8; s.rows.slice(0, 200).forEach(r => { w = Math.max(w, Math.min(60, [...String(r[i] ?? '')].reduce((n, ch) => n + (ch > '\u00ff' ? 2 : 1), 2))) }); c.width = w; if (s.fmt?.[i]) c.numFmt = s.fmt[i] })
  }
  return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
