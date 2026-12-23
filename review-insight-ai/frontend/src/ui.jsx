import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { X, DatabaseZap, Search, Trash2, ThumbsUp } from 'lucide-react'
import { F } from './metrics'

export const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
export const C = { own: '#2456e6', comp: '#b08cf2', pos: '#2456e6', neg: '#e5484d', neu: '#c3cbdc', ai: '#6d3fd1' }
export const LABEL = { pos: '긍정', neg: '부정', neu: '중립' }
export const cx = (...a) => a.filter(Boolean).join(' ')

const TONE = { blue: 'bg-bluebg text-blue', violet: 'bg-violetbg text-violet', red: 'bg-redbg text-red', amber: 'bg-amberbg text-amber', green: 'bg-greenbg text-green', gray: 'bg-tint text-sub' }
export const Badge = ({ tone = 'gray', children }) => <span className={cx('inline-flex items-center rounded-md px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap', TONE[tone])}>{children}</span>
export const Sent = ({ l }) => <Badge tone={{ pos: 'blue', neg: 'red', neu: 'gray' }[l]}>{LABEL[l]}</Badge>
export const Level = ({ v }) => <Badge tone={{ 높음: 'red', 보통: 'amber', 낮음: 'gray' }[v]}>영향 {v}</Badge>
export const Conf = ({ v }) => <Badge tone={{ 높음: 'green', 보통: 'blue', 낮음: 'gray' }[v]}>신뢰 {v}</Badge>
export const Tier = ({ v }) => <Badge tone={{ 긴급: 'red', 단기: 'amber', 중장기: 'blue' }[v]}>{v}</Badge>
export const Own = ({ own }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-sub"><i className="size-2.5 rounded-sm" style={{ background: own ? C.own : C.comp }} />{own ? '자사' : '경쟁사'}</span>

export const Card = ({ title, note, right, children, className }) => <section className={cx('card', className)}>
  {(title || right) && <header className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2"><div><h2 className="m-0 text-[17px] font-bold leading-snug">{title}</h2>{note && <p className="m-0 mt-1 text-sm text-sub">{note}</p>}</div>{right}</header>}
  {children}</section>
export const Head = ({ title, desc, children }) => <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="max-w-[720px]"><h1 className="m-0 text-[26px] font-extrabold leading-tight text-navy">{title}</h1>{desc && <p className="m-0 mt-2 text-sub">{desc}</p>}</div><div className="flex flex-wrap gap-2">{children}</div></div>
export const Empty = ({ title = '표시할 데이터가 없습니다', children, action }) => <div className="flex flex-col items-center gap-2 rounded-lg bg-tint px-6 py-10 text-center"><b>{title}</b>{children && <p className="m-0 max-w-[460px] text-sm text-sub">{children}</p>}{action}</div>
export const NoTraffic = ({ what = '조회수·구매 데이터' }) => { const { go, mode } = useApp(); return <Empty title="데이터 미수집" action={mode === 'live' && <button className="btn ghost" onClick={() => go('reviews')}>유입 데이터 올리기</button>}>{what}가 없어 계산하지 않았습니다. 리뷰 수로 추정한 값도 표시하지 않습니다.</Empty> }

export function Modal({ title, onClose, children, wide, footer }) {
  const ref = useRef(null)
  useEffect(() => { const prev = document.activeElement, k = e => { if (e.key === 'Escape') onClose() }; ref.current?.focus(); addEventListener('keydown', k); return () => { removeEventListener('keydown', k); prev?.focus?.() } }, [])
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy/45 sm:items-center sm:p-6" onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cx('flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white outline-none sm:rounded-2xl', wide ? 'max-w-[860px]' : 'max-w-[560px]')}>
      <header className="flex items-center justify-between gap-4 border-b border-line py-3 pl-6 pr-3"><h2 className="m-0 text-lg font-bold">{title}</h2><button className="grid size-11 place-items-center rounded-lg hover:bg-tint" aria-label="닫기" onClick={onClose}><X size={20} /></button></header>
      <div className="overflow-y-auto px-6 py-5">{children}</div>{footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{footer}</footer>}
    </div></div>
}
export const Field = ({ id, label, children, req, hint }) => <div><label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}{req && <span className="text-red"> *</span>}</label>{children}{hint && <p className="m-0 mt-1 text-[13px] text-sub">{hint}</p>}</div>
export function Tabs({ value, onChange, items, label }) { return <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-lg bg-tint p-1">{items.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)} className={cx('min-h-9 rounded-md px-3 text-sm font-semibold', v === value ? 'bg-white text-blue shadow-sm' : 'text-sub hover:text-ink')}>{t}</button>)}</div> }
export const Legend = ({ items }) => <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-sub">{items.map(([t, c]) => <span key={t} className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm" style={{ background: c }} />{t}</span>)}</div>

// ── 차트
const Tip = ({ active, payload, label, fmt }) => active && payload?.length ? <div className="rounded-lg border border-line bg-white px-3 py-2 text-[13px] shadow-md"><b className="block">{payload[0].payload.full || label || payload[0].name}</b>{payload.filter(p => p.value != null).map(p => <div key={p.dataKey} className="flex items-center gap-2"><i className="size-2 rounded-sm" style={{ background: p.payload.fill || p.color }} /><span className="text-sub">{p.name}</span><span className="ml-auto font-semibold">{(fmt || F.n)(p.value)}</span></div>)}</div> : null
const axis = { tickLine: false, axisLine: false }
const compact = v => v >= 10000 ? (v / 10000).toFixed(v % 10000 ? 1 : 0) + '만' : v.toLocaleString()
export const Bars = ({ data, series, h = 240, fmt, stack, unit = '' }) => <ResponsiveContainer width="100%" height={h}><BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="22%"><CartesianGrid vertical={false} stroke="#e8ebf3" /><XAxis dataKey="label" {...axis} minTickGap={14} /><YAxis {...axis} width={46} allowDecimals={false} tickFormatter={v => compact(v) + unit} /><Tooltip content={<Tip fmt={fmt} />} cursor={{ fill: '#f4f6fb' }} />{series.map(([k, n, c], i) => <Bar key={k} dataKey={k} name={n} fill={c} stackId={stack ? 's' : undefined} stroke="#fff" strokeWidth={stack ? 1 : 0} radius={!stack || i === series.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={36} isAnimationActive={false} />)}</BarChart></ResponsiveContainer>
export const Lines = ({ data, series, h = 240, fmt, unit = '', domain }) => <ResponsiveContainer width="100%" height={h}><LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}><CartesianGrid vertical={false} stroke="#e8ebf3" /><XAxis dataKey="label" {...axis} minTickGap={18} /><YAxis {...axis} width={46} domain={domain || [0, 'auto']} tickFormatter={v => compact(v) + unit} /><Tooltip content={<Tip fmt={fmt} />} cursor={{ stroke: '#9aa6c2' }} />{series.map(([k, n, c]) => <Line key={k} dataKey={k} name={n} stroke={c} strokeWidth={2} dot={data.length < 3} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} connectNulls isAnimationActive={false} />)}</LineChart></ResponsiveContainer>
export function Donut({ items, center, sub, onPick }) {
  const total = items.reduce((s, i) => s + i.value, 0)
  return <div className="flex flex-wrap items-center justify-center gap-6"><div className="relative size-[190px] shrink-0"><ResponsiveContainer><PieChart><Pie data={items.map(i => ({ ...i, name: i.label, fill: i.color }))} dataKey="value" innerRadius={62} outerRadius={92} startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={2} isAnimationActive={false}>{items.map(i => <Cell key={i.label} fill={i.color} />)}</Pie><Tooltip content={<Tip />} /></PieChart></ResponsiveContainer><div className="pointer-events-none absolute inset-0 grid place-content-center text-center"><b className="text-[28px] font-extrabold leading-none">{center}</b><span className="mt-1 text-[13px] text-sub">{sub}</span></div></div>
    <ul className="m-0 flex list-none flex-col gap-1 p-0">{items.map(i => <li key={i.label}><button disabled={!onPick || !i.value} onClick={() => onPick(i)} className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-tint disabled:opacity-100"><i className="size-3 rounded-sm" style={{ background: i.color }} /><span className="w-10">{i.label}</span><b>{F.pct(total ? i.value / total : null)}</b><span className="text-sm text-sub">{F.n(i.value)}건</span></button></li>)}</ul></div>
}
// 이름이 긴 항목 비교용 가로 막대
export const HBars = ({ rows, max, fmt, color, onPick }) => { const m = max || Math.max(...rows.map(r => r.v || 0), 1); return <div className="flex flex-col">{rows.map(r => { const E = onPick ? 'button' : 'div'; return <E key={r.label} onClick={onPick && (() => onPick(r))} className={cx('grid w-full grid-cols-[minmax(84px,34%)_1fr_auto] items-center gap-3 rounded-md px-1 py-2 text-left text-sm', onPick && 'hover:bg-tint')}><span className="leading-tight">{r.label}</span><span className="h-3.5"><i className="block h-full rounded-r" style={{ width: `${(r.v || 0) / m * 100}%`, background: r.color || color || C.own }} /></span><b className="min-w-12 text-right">{r.v == null ? (r.none || '미수집') : (fmt || F.n)(r.v)}</b></E> })}</div> }
// 긍정/부정 양방향 막대
export const Diverge = ({ rows, onPick }) => { const m = Math.max(...rows.flatMap(r => [r.pos, r.neg]), 1); return <div>{rows.map(r => <div key={r.label} className="grid grid-cols-[88px_1fr_1fr] items-center gap-2 py-1.5 text-sm sm:grid-cols-[110px_1fr_1fr_64px]"><span className="leading-tight">{r.label}</span><button disabled={!r.neg} onClick={() => onPick(r, 'neg')} aria-label={`${r.label} 부정 ${r.neg}건 보기`} className="flex min-h-9 items-center justify-end gap-2 rounded hover:bg-redbg disabled:opacity-100"><span className="text-[13px]">{r.neg}</span><i className="h-4 rounded-l" style={{ width: `${r.neg / m * 78}%`, background: C.neg }} /></button><button disabled={!r.pos} onClick={() => onPick(r, 'pos')} aria-label={`${r.label} 긍정 ${r.pos}건 보기`} className="flex min-h-9 items-center gap-2 rounded hover:bg-bluebg disabled:opacity-100"><i className="h-4 rounded-r" style={{ width: `${r.pos / m * 78}%`, background: C.pos }} /><span className="text-[13px]">{r.pos}</span></button><b className="hidden text-right sm:block">{F.pct(r.rate, 0)}</b></div>)}</div> }

// ── 리뷰
export function ReviewItem({ r, hit, onDelete }) {
  const { data } = useApp(), p = data.products.find(p => p.id === r.productId)
  return <article className="border-b border-line py-4 last:border-0">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-sub"><Sent l={r.a.l} />{r.a.ai && <Badge tone="violet">AI 재판정</Badge>}{r.a.x && <Badge tone="amber">별점과 내용이 다름</Badge>}<b className="text-ink">{r.rating ? `★ ${r.rating}` : '별점 없음'}</b><span>{p?.brand} {p?.name}</span><span>{r.date}{r.hour != null && ` ${r.hour}시`}</span>{onDelete && <button aria-label="리뷰 삭제" className="ml-auto grid size-9 place-items-center rounded-md hover:bg-redbg hover:text-red" onClick={onDelete}><Trash2 size={16} /></button>}</div>
    <p className="m-0 mt-2 leading-relaxed">{r.a.cl.length ? r.a.cl.map((c, i) => <span key={i} title={[...c.k, c.w].filter(Boolean).join(', ')} className={cx('mr-1 rounded px-0.5', hit && (c.k.includes(hit) || c.w === hit || c.t.includes(hit)) ? 'bg-amberbg font-semibold' : c.p < 0 ? 'bg-redbg' : c.p > 0 ? 'bg-bluebg' : c.w ? 'bg-violetbg' : '')}>{c.t}{i < r.a.cl.length - 1 ? ' ' : ''}</span>) : r.content}</p>
    <div className="mt-2 flex flex-wrap gap-x-3 text-[13px] text-sub">{r.option && <span>옵션 {r.option}</span>}{r.channel && <span>{r.channel}</span>}{r.author && <span>{r.author}</span>}{r.likes > 0 && <span className="inline-flex items-center gap-1"><ThumbsUp size={13} />{r.likes}</span>}</div></article>
}
export function ReviewModal({ title, ids, hit, onClose }) {
  const { data } = useApp(), [q, setQ] = useState(''), [n, setN] = useState(20)
  const rows = useMemo(() => { const s = new Set(ids); return data.reviews.filter(r => s.has(r.id)).sort((a, b) => b.date.localeCompare(a.date)) }, [ids, data])
  const f = rows.filter(r => r.content.includes(q.trim()))
  return <Modal wide title={`${title} 리뷰 ${rows.length}건`} onClose={onClose}><div className="relative mb-2"><Search size={18} className="absolute left-3 top-3.5 text-sub" /><input id="rm-q" aria-label="목록 안에서 검색" className="field !pl-10" placeholder="목록 안에서 검색" value={q} onChange={e => setQ(e.target.value)} /></div>{f.slice(0, n).map(r => <ReviewItem key={r.id} r={r} hit={hit} />)}{!f.length && <Empty title="검색 결과가 없습니다" />}{f.length > n && <button className="btn line mt-4 w-full" onClick={() => setN(n + 20)}>더 보기 ({f.length - n}건)</button>}</Modal>
}
export const Quote = ({ r }) => <blockquote className="m-0 rounded-lg bg-tint px-3 py-2 text-sm">{r.rating ? <b className="mr-1.5">★{r.rating}</b> : null}{r.content}</blockquote>
export function SampleNote() { const { mode } = useApp(); return mode === 'sample' ? <Badge tone="amber">샘플</Badge> : null }
export { DatabaseZap }
