import React, { useState } from 'react'
import { Field, Tabs } from '../ui'
export default function Login({ store }) {
  const [tab, setTab] = useState('login'), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async e => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.target)); setBusy(true); setErr(''); try { await store[tab](b) } catch (x) { setErr(x.message); setBusy(false) } }
  return <div className="grid min-h-dvh lg:grid-cols-2"><div className="flex flex-col justify-between gap-10 bg-navy p-8 text-white lg:p-14"><b className="text-xl font-extrabold">REVIEW INSIGHT AI</b><div><h1 className="m-0 max-w-[480px] text-[34px] font-extrabold leading-tight">리뷰에서 다음에 고칠 것을 찾습니다</h1><p className="mt-4 max-w-[440px] text-[#cfd8f3]">리뷰를 올리면 반복되는 불만, 경쟁사와의 차이, 개선 우선순위를 근거 리뷰와 함께 보여 줍니다.</p></div><span className="text-sm text-[#b9c5ea]">기업별 데이터는 서로 분리되어 저장됩니다.</span></div>
    <div className="grid place-items-center p-6"><form key={tab} onSubmit={submit} className="flex w-full max-w-[380px] flex-col gap-4"><Tabs label="로그인 또는 가입" value={tab} onChange={t => { setTab(t); setErr('') }} items={[['login', '로그인'], ['signup', '기업 회원가입']]} />
      {tab === 'signup' && <><Field id="company" label="기업명" req><input id="company" name="company" className="field" required maxLength={80} autoComplete="organization" /></Field><Field id="name" label="담당자 이름" req><input id="name" name="name" className="field" required maxLength={40} autoComplete="name" /></Field></>}
      <Field id="email" label="이메일" req><input id="email" name="email" type="email" className="field" required autoComplete="username" /></Field>
      <Field id="password" label="비밀번호" req hint={tab === 'signup' ? '10자 이상. 가입한 사람이 기업 관리자가 됩니다.' : ''}><input id="password" name="password" type="password" className="field" required minLength={tab === 'signup' ? 10 : 1} autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} /></Field>
      {err && <p role="alert" className="m-0 text-red">{err}</p>}<button className="btn primary" disabled={busy}>{tab === 'login' ? '로그인' : '가입하고 시작하기'}</button></form></div></div>
}
