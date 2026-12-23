import React, { useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, Package, MessagesSquare, Smile, Hash, ClipboardList, Scale, Clock, Lightbulb, FileText, Settings, Menu, Search, X, FlaskConical, LogOut } from 'lucide-react'
import { Ctx, cx, ReviewModal, Modal } from './ui'
import { SampleStore, ArtifactStore, HttpStore } from './store'
import { PERIODS, range, makeView } from './metrics'
import { Dashboard, Sentiment, Keywords, Timing } from './pages/analysis'
import { Products, Reviews, Workspace } from './pages/data'
import { Feedback, Compare, Proposals, Report } from './pages/strategy'
import Login from './pages/Login'

const NAV = [['dashboard', '통합 대시보드', LayoutDashboard, Dashboard], ['products', '제품 데이터 관리', Package, Products], ['reviews', '리뷰 데이터 수집', MessagesSquare, Reviews], ['sentiment', '만족도·감성 분석', Smile, Sentiment], ['keywords', '주요 키워드 분석', Hash, Keywords], ['feedback', '고객 피드백 분석', ClipboardList, Feedback], ['compare', '경쟁사 비교', Scale, Compare], ['timing', '시간대·구매 행동', Clock, Timing], ['proposals', 'AI 개선·신제품 제안', Lightbulb, Proposals], ['report', 'AI 분석 보고서', FileText, Report], ['workspace', '연동·계정 설정', Settings, Workspace]]
const isServer = import.meta.env.MODE !== 'artifact'
const mem = { get: k => { try { return JSON.parse(localStorage.getItem('ria.' + k)) } catch { return null } }, set: (k, v) => { try { localStorage.setItem('ria.' + k, JSON.stringify(v)) } catch { /* 저장소가 막힌 브라우저 */ } } }
const route = () => NAV.some(n => n[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard'

export default function App() {
  const [stores] = useState(() => ({ sample: new SampleStore(), live: isServer ? new HttpStore() : new ArtifactStore() }))
  const [, tick] = useState(0), [mode, setMode0] = useState(() => mem.get('mode') || 'sample'), [page, setPage] = useState(route)
  const [period, setP] = useState(() => mem.get('period') || '90'), [custom, setCustom] = useState(() => mem.get('custom') || {}), [scope, setScope] = useState('all')
  const [query, setQuery] = useState(''), [nav, setNav] = useState(false), [modal, setModal] = useState(null), [toast, setToast] = useState(null), [ask, setAsk] = useState(null)
  useEffect(() => { const f = () => tick(n => n + 1), off = [stores.sample.on(f), stores.live.on(f)]; stores.live.init(); const h = () => { setPage(route()); scrollTo(0, 0) }; addEventListener('hashchange', h); return () => { off.forEach(o => o()); removeEventListener('hashchange', h) } }, [])
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t) } }, [toast])
  const store = stores[mode], data = store.data
  const rng = useMemo(() => range(period, custom), [period, custom])
  const valid = ['all', 'own', 'comp'].includes(scope) || data.products.some(p => p.id === scope) ? scope : 'all'
  const view = useMemo(() => makeView(data, rng, valid), [data, rng, valid])
  const go = p => { setNav(false); location.hash = p; setPage(p); scrollTo(0, 0) }
  const setMode = m => { setMode0(m); mem.set('mode', m); setScope('all') }
  const say = (t, bad) => setToast({ t, bad })
  const run = async (f, ok) => { try { const r = await f(); if (ok) say(ok); return r ?? true } catch (e) { say(e.message || '처리하지 못했습니다.', true); return null } }
  const app = { store, live: stores.live, ai: stores.live, mode, setMode, data, view, rng, scope: valid, setScope, period, custom, go, query, setQuery, say, run, isServer, openReviews: (title, ids, hit) => setModal({ title, ids, hit }), confirm: setAsk, setPeriod: p => { setP(p); mem.set('period', p) } }
  if (isServer && !stores.live.ready) return <p className="p-10 font-semibold text-navy">불러오는 중입니다</p>
  if (isServer && !stores.live.user) return <Login store={stores.live} />
  const Page = NAV.find(n => n[0] === page)[3], filtered = !['workspace', 'products'].includes(page)

  return <Ctx.Provider value={app}><div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
    {nav && <div className="fixed inset-0 z-30 bg-navy/45 lg:hidden" onClick={() => setNav(false)} />}
    <aside className={cx('fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col overflow-y-auto bg-navy text-white lg:sticky lg:top-0 lg:h-dvh lg:w-auto lg:visible lg:translate-x-0', nav ? 'visible' : 'invisible -translate-x-full')}>
      <div className="flex items-center justify-between py-5 pl-5 pr-3"><button className="flex items-center gap-2.5 text-left" onClick={() => go('dashboard')}><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M4 5h22a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H13l-6 5v-5H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="#4c78ff" /><path d="M8 17v-4M13 17V9M18 17v-5M23 17v-7" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg><span className="text-[17px] font-extrabold leading-tight">REVIEW<br />INSIGHT AI</span></button><button className="grid size-11 place-items-center lg:hidden" aria-label="메뉴 닫기" onClick={() => setNav(false)}><X /></button></div>
      <nav aria-label="주요 메뉴" className="flex flex-col gap-0.5 px-3">{NAV.map(([id, t, I]) => <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined} onClick={e => { e.preventDefault(); go(id) }} className={cx('flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] no-underline', id === 'workspace' && 'mt-3', page === id ? 'bg-white font-bold text-navy' : 'text-[#cfd8f3] hover:bg-navy2 hover:text-white')}><I size={18} className="shrink-0" />{t}</a>)}</nav>
      <div className="mt-auto p-4 text-sm text-[#b9c5ea]">{isServer && stores.live.user && <div className="flex items-center justify-between gap-2"><span><b className="block text-white">{stores.live.user.company}</b>{stores.live.user.name} · {stores.live.user.role === 'admin' ? '관리자' : '일반 사용자'}</span><button className="grid size-11 place-items-center rounded-lg hover:bg-navy2" aria-label="로그아웃" onClick={() => run(() => stores.live.logout())}><LogOut size={18} /></button></div>}</div>
    </aside>
    <div>
      <header className="z-20 border-b border-line bg-white px-4 py-3 sm:px-7 lg:sticky lg:top-0"><div className="flex flex-wrap items-center gap-2">
        <button className="grid size-11 place-items-center rounded-lg hover:bg-tint lg:hidden" aria-label="메뉴 열기" onClick={() => setNav(true)}><Menu /></button>
        <form role="search" className="relative flex-1 basis-44" onSubmit={e => { e.preventDefault(); go('reviews') }}><Search size={18} className="absolute left-3 top-3.5 text-sub" /><input id="q" type="search" aria-label="리뷰 검색" placeholder="리뷰 내용 검색" className="field !pl-10" value={query} onChange={e => setQuery(e.target.value)} /></form>
        <div role="group" aria-label="데이터 종류" className="flex rounded-lg border border-[#cbd2e1] p-0.5">{[['sample', '샘플'], ['live', '실제 데이터']].map(([m, t]) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} className={cx('min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-semibold', mode === m ? m === 'sample' ? 'bg-amberbg text-amber' : 'bg-blue text-white' : 'text-sub')}>{t}</button>)}</div>
        {!isServer && <claude-share></claude-share>}
      </div>
        {filtered && <div className="mt-2 flex flex-wrap items-center gap-2"><select id="period" aria-label="기간" className="field !w-auto flex-1 !text-[15px] sm:flex-none" value={period} onChange={e => app.setPeriod(e.target.value)}>{PERIODS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          {period === 'custom' ? <span className="flex flex-wrap items-center gap-1.5">{['from', 'to'].map((k, i) => <React.Fragment key={k}>{i ? '~' : ''}<input id={'d-' + k} type="date" aria-label={i ? '종료일' : '시작일'} className="field !w-[156px]" value={custom[k] || rng[k]} onChange={e => { const c = { ...custom, [k]: e.target.value }; setCustom(c); mem.set('custom', c) }} /></React.Fragment>)}</span> : <span className="hidden px-1 text-sm text-sub sm:inline">{rng.from} ~ {rng.to}</span>}
          <select id="scope" aria-label="제품 범위" className="field !w-auto max-w-full flex-1 !text-[15px] sm:ml-auto sm:flex-none" value={valid} onChange={e => setScope(e.target.value)}><option value="all">전체 제품</option><option value="own">자사 제품</option><option value="comp">경쟁사 제품</option>{data.products.map(p => <option key={p.id} value={p.id}>{p.brand} {p.name}</option>)}</select></div>}
      </header>
      {mode === 'sample' ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-amberbg px-4 py-2 text-sm text-amber sm:px-7"><FlaskConical size={16} className="hidden sm:block" /><span><b>샘플 데이터입니다.</b> 브랜드, 리뷰, 조회수, 구매 수치는 모두 가상이며 실제 실적이 아닙니다.</span><button className="font-bold underline" onClick={() => { setMode('live'); go('reviews') }}>실제 데이터 올리기</button></div>
        : stores.live.note ? <div className="bg-redbg px-4 py-2 text-sm text-red sm:px-7">{stores.live.note}</div> : null}
      <main className="mx-auto max-w-[1320px] px-4 py-7 sm:px-7">{mode === 'live' && !store.ready ? <p className="font-semibold">저장된 데이터를 불러오는 중입니다</p> : <Page key={mode + page} />}</main>
    </div></div>
    {modal && <ReviewModal {...modal} onClose={() => setModal(null)} />}
    {ask && <Modal title={ask.title} onClose={() => setAsk(null)} footer={<><button className="btn line" onClick={() => setAsk(null)}>취소</button><button className="btn danger" onClick={() => { ask.ok(); setAsk(null) }}>{ask.label || '삭제'}</button></>}><p className="m-0">{ask.body}</p></Modal>}
    {toast && <div role="status" className={cx('fixed bottom-5 left-1/2 z-[60] w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-lg px-5 py-3 font-semibold text-white shadow-lg', toast.bad ? 'bg-red' : 'bg-navy')}>{toast.t}</div>}
  </Ctx.Provider>
}
