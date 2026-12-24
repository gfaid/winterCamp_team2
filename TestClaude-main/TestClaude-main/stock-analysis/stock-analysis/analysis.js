// 주가 흐름 분석. 화면과 무관한 순수 계산이라 다른 곳에서도 그대로 쓸 수 있습니다.
// 입력: 종가 배열. 출력: {head, trend, items:[{s:'up'|'down'|'flat', t:제목, d:설명}], piv}
const A=(()=>{
const won=x=>Math.round(x).toLocaleString('ko-KR')+'원';
const P=(x,sign)=>(sign&&x>0?'+':'')+(x*100).toFixed(Math.abs(x)<.1?1:0)+'%';
const ma=(a,n)=>a.map((_,i)=>{if(i<n-1)return null;let s=0;for(let k=i-n+1;k<=i;k++){if(a[k]==null)return null;s+=a[k]}return s/n});
const mv=x=>P(Math.abs(x))+(x<0?' 하락':' 상승');
const sd=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)};
const ret=a=>a.slice(1).map((x,i)=>x/a[i]-1);
const day=s=>+s.slice(5,7)+'월 '+ +s.slice(8,10)+'일';
const mon=s=>s.slice(0,4)+'년 '+ +s.slice(5,7)+'월';
function rsi(a,n=14){
  if(a.length<=n)return null;let u=0,d=0;
  for(let i=1;i<a.length;i++){const c=a[i]-a[i-1],g=Math.max(c,0),l=Math.max(-c,0);
    if(i<=n){u+=g/n;d+=l/n}else{u=(u*(n-1)+g)/n;d=(d*(n-1)+l)/n}}
  return u+d===0?50:100*u/(u+d);
}
// 일정 폭 이상 되돌린 지점만 고점과 저점으로 인정합니다.
function pivots(a,th){
  const out=[];let hi=0,lo=0,dir=0;
  for(let i=1;i<a.length;i++){
    if(a[i]>a[hi])hi=i;if(a[i]<a[lo])lo=i;
    // 반대쪽 전환이 확인되기 전에 더 낮은 저점이나 더 높은 고점이 나오면 그 자리로 옮깁니다.
    const z=out[out.length-1];
    if(z&&dir>0&&a[i]<z.v){z.i=i;z.v=a[i];hi=i;continue}
    if(z&&dir<0&&a[i]>z.v){z.i=i;z.v=a[i];lo=i;continue}
    if(dir>=0&&a[i]<=a[hi]*(1-th)){out.push({i:hi,v:a[hi],k:'H'});dir=-1;lo=i}
    else if(dir<=0&&a[i]>=a[lo]*(1+th)){out.push({i:lo,v:a[lo],k:'L'});dir=1;hi=i}
  }
  return out.filter(p=>p.i>0);
}
function run({days,close,kospi,months,mclose,kmon}){
  const s=close.findIndex(x=>x!=null),c=close.slice(s),D=days.slice(s),K=kospi.slice(s),n=c.length,now=c[n-1],it=[];
  let g='';const add=(s,t,b,d)=>it.push({s,t,b,d,g}); // g: 묶음, b: 짧은 근거, d: 설명
  if(n<30)return{head:'상장한 지 얼마 되지 않아 흐름을 판단하기에는 자료가 부족합니다.',trend:0,items:it,piv:[],th:0};
  const r=ret(c),sig=sd(r.slice(-60)),th=Math.min(.25,Math.max(.06,5*sig));
  if(c.slice(-20).every(x=>x===now))return{head:'최근 한 달 동안 가격이 변하지 않았습니다. 거래가 정지된 종목일 수 있습니다.',trend:0,items:it,piv:[],th};
  const m5=ma(c,5),m20=ma(c,20),m60=ma(c,60),e=n-1;
  let score=0;const m1=now/c[Math.max(0,n-22)]-1;score+=m1>.03?1:m1<-.03?-1:0;

  // 1. 이동평균선 배열
  g='trend';
  if(m60[e]!=null){
    const[a,b,d]=[m5[e],m20[e],m60[e]];
    if(a>b&&b>d){score+=2;add('up','이동평균선 정배열','5일 > 20일 > 60일 평균',`5일 평균 ${won(a)}, 20일 평균 ${won(b)}, 60일 평균 ${won(d)}으로 짧은 기간의 평균이 더 높습니다. 최근에 산 사람일수록 비싸게 샀다는 뜻이며, 상승 추세에서 나타나는 배열입니다.`)}
    else if(a<b&&b<d){score-=2;add('down','이동평균선 역배열','5일 < 20일 < 60일 평균',`5일 평균 ${won(a)}, 20일 평균 ${won(b)}, 60일 평균 ${won(d)}으로 짧은 기간의 평균이 더 낮습니다. 하락 추세에서 나타나는 배열이며, 반등하더라도 위쪽 평균선 근처에서 매물이 나오기 쉽습니다.`)}
    else{score+=a>d?.5:-.5;add('flat','이동평균선이 엇갈림','5일, 20일, 60일 순서가 섞임',`5일 평균 ${won(a)}, 20일 평균 ${won(b)}, 60일 평균 ${won(d)}으로 순서가 섞여 있습니다. 단기 흐름과 중기 흐름의 방향이 달라 추세가 바뀌는 과정이거나 방향이 없는 구간입니다.`)}
    let x=-1;for(let i=e;i>0&&m60[i-1]!=null;i--)if((m20[i]>m60[i])!==(m20[i-1]>m60[i-1])){x=i;break}
    if(x>0&&e-x<=60){const up=m20[x]>m60[x],f=now/c[x]-1;
      add(up?'up':'down',(up?'골든크로스':'데드크로스')+' 발생',`${day(D[x])} 이후 ${mv(f)}`,`${day(D[x])}에 20일 평균선이 60일 평균선을 ${up?'위로':'아래로'} 뚫었습니다. 그 뒤 주가는 ${mv(f)}했습니다. ${(up?f>.02:f<-.02)?'신호와 같은 방향으로 이어진 셈입니다.':(up?f<-.02:f>.02)?'신호와 반대로 움직여 이번에는 잘 맞지 않았습니다.':'아직 뚜렷한 결과는 나오지 않았습니다.'}`)}
  }

  // 2. 고점과 저점의 구조, 쌍바닥과 쌍봉
  g='shape';
  const piv=pivots(c,th),H=piv.filter(p=>p.k==='H').slice(-2),L=piv.filter(p=>p.k==='L').slice(-2);
  if(H.length===2&&L.length===2){
    const hu=H[1].v>H[0].v,lu=L[1].v>L[0].v,tx=`최근 두 고점은 ${won(H[0].v)}(${day(D[H[0].i])})에서 ${won(H[1].v)}(${day(D[H[1].i])})으로, 두 저점은 ${won(L[0].v)}(${day(D[L[0].i])})에서 ${won(L[1].v)}(${day(D[L[1].i])})으로 움직였습니다. `;
    if(now<L[1].v*.99&&(hu||lu)){score-=1;add('down','직전 저점 아래로 이탈',`${won(L[1].v)}보다 ${P(1-now/L[1].v)} 낮음`,tx+`지금 주가는 직전 저점인 ${won(L[1].v)}보다 ${P(1-now/L[1].v)} 낮습니다. 버티던 가격이 무너져, 앞으로 반등할 때 이 가격이 저항으로 작용하기 쉽습니다.`)}
    else if(now>H[1].v*1.01&&!(hu&&lu)){score+=1;add('up','직전 고점 위로 돌파',`${won(H[1].v)}보다 ${P(now/H[1].v-1)} 높음`,tx+`지금 주가는 직전 고점인 ${won(H[1].v)}보다 ${P(now/H[1].v-1)} 높습니다. 막히던 가격을 넘어서, 이 가격을 지키는지가 추세 전환을 가르는 기준입니다.`)}
    else if(hu&&lu){score+=1;add('up','고점과 저점이 함께 높아짐',`저점 ${won(L[0].v)} → ${won(L[1].v)}`,tx+'오를 때 더 오르고 내릴 때 덜 내리는 상승 추세의 전형적인 모습입니다.')}
    else if(!hu&&!lu){score-=1;add('down','고점과 저점이 함께 낮아짐',`고점 ${won(H[0].v)} → ${won(H[1].v)}`,tx+`반등이 직전 고점을 넘지 못하는 하락 추세의 모습입니다. ${won(H[1].v)}을 넘어서야 이 구조가 깨집니다.`)}
    else if(!hu&&lu)add('flat','삼각수렴','움직이는 폭이 좁아지는 중',tx+'위아래 폭이 점점 좁아지고 있습니다. 이런 구간은 한쪽으로 벗어날 때 움직임이 커지는 경우가 많습니다.');
    else add('flat','움직임의 폭이 커짐','고점은 높아지고 저점은 낮아짐',tx+'고점은 높아지고 저점은 낮아져 방향보다 변동이 커진 상태입니다.');
  }
  const pair=(A,k)=>{
    if(A.length<2)return;const[a,b]=A,mid=piv.filter(p=>p.k!==k&&p.i>a.i&&p.i<b.i).pop();
    if(!mid||Math.abs(b.v/a.v-1)>.05||b.i-a.i<8||e-b.i>60)return;
    const low=k==='L',ok=low?now>mid.v:now<mid.v,bad=low?now<b.v*.97:now>b.v*1.03;if(bad||!ok&&Math.abs(mid.v/now-1)>.2)return;
    score+=low?1:-1;
    add(low?'up':'down',(low?'쌍바닥':'쌍봉')+(ok?' 완성':' 형성 중'),`기준선 ${won(mid.v)}`,`${day(D[a.i])} ${won(a.v)}과 ${day(D[b.i])} ${won(b.v)}, 비슷한 가격에서 두 번 ${low?'멈추고 반등했습니다':'막히고 내려왔습니다'}. 기준선은 두 ${low?'저점':'고점'} 사이의 ${won(mid.v)}이며, ${ok?`이미 ${low?'넘어서':'무너져'} 패턴이 완성됐습니다.`:`이 가격을 ${low?'넘어야':'밑돌아야'} 패턴이 완성됩니다. 지금은 기준선까지 ${P(Math.abs(mid.v/now-1))} 남았습니다.`}`);
  };
  pair(L,'L');pair(H,'H');

  // 3. 박스권
  const w=c.slice(-40),wh=Math.max(...w),wl=Math.min(...w);
  if(n>=40&&wh/wl-1<.12)add('flat','박스권',`${won(wl)} ~ ${won(wh)}`,`최근 40거래일 동안 ${won(wl)}에서 ${won(wh)} 사이, ${P(wh/wl-1)} 폭 안에서만 움직였습니다. 지금은 그 범위의 ${now>=wh-(wh-wl)/3?'위쪽':now<=wl+(wh-wl)/3?'아래쪽':'가운데'}에 있습니다.`);

  // 4. RSI
  g='short';
  const R=rsi(c);
  if(R>=70)add('down','단기 과열',`RSI ${R.toFixed(0)}`,`RSI(14일)가 ${R.toFixed(0)}입니다. 70을 넘으면 짧은 기간에 많이 올랐다고 봅니다. 강한 상승장에서는 높은 상태가 오래 이어지기도 합니다.`);
  else if(R<=30)add('up','단기 과매도',`RSI ${R.toFixed(0)}`,`RSI(14일)가 ${R.toFixed(0)}입니다. 30 아래면 짧은 기간에 많이 내렸다고 봅니다. 반등이 나오기 쉬운 자리지만 하락 추세에서는 낮은 상태가 이어지기도 합니다.`);
  else add('flat','과열도 과매도도 아님',`RSI ${R.toFixed(0)}`,`RSI(14일)는 ${R.toFixed(0)}입니다. 70 이상이면 과열, 30 이하면 과매도로 보는데 그 사이에 있어 단기 쏠림은 없습니다.`);

  // 5. 변동성
  if(r.length>=80){const a=sd(r.slice(-20)),b=sd(r.slice(-80,-20)),q=a/b;
    if(q>1.3||q<.7)add('flat',q>1?'변동성 확대':'변동성 축소',`하루 ${P(b)} → ${P(a)}`,`최근 20일은 하루에 보통 ${P(a)} 안팎으로 움직였고, 그 앞 60일은 ${P(b)}였습니다. ${q>1?'하루 등락이 커져 단기 위험이 높아진 상태입니다.':'시장의 관심이 줄었거나 다음 방향을 기다리는 상태입니다.'}`)}

  // 6. 코스피와 비교
  g='long';
  if(n>63){const a=now/c[n-64]-1,b=K[n-1]/K[n-64]-1,f=a-b;
    add(f>.03?'up':f<-.03?'down':'flat',f>.03?'코스피보다 강함':f<-.03?'코스피보다 약함':'코스피와 비슷하게 움직임',`3개월 ${P(a,1)}, 코스피 ${P(b,1)}`,`최근 3개월 동안 이 종목은 ${mv(a)}, 코스피는 ${mv(b)}했습니다. ${Math.abs(f)<=.03?'시장 전체 흐름을 거의 그대로 따라갔습니다.':f>0?'시장보다 나은 성과입니다.':'시장보다 더 부진했습니다.'}`)}

  // 7. 월별 장기 흐름
  const j=mclose.findIndex(x=>x!=null),M=mclose.slice(j),MM=months.slice(j),q=M.length;
  if(q>=24){
    const hi=M.indexOf(Math.max(...M)),lo=M.indexOf(Math.min(...M)),y=ma(M,12)[q-1];
    if(lo<hi&&hi<q-1){const back=(M[hi]-now)/(M[hi]-M[lo]);
      add(back>.5?'down':'flat','장기 상승 뒤 되돌림',`상승분의 ${P(back)}를 반납`,`월말 종가로 보면 ${mon(MM[lo])} ${won(M[lo])}에서 ${mon(MM[hi])} ${won(M[hi])}까지 ${(M[hi]/M[lo]).toFixed(1)}배로 올랐고, 지금은 그 상승분의 ${P(back)}를 되돌렸습니다. ${back>.618?'흔히 보는 되돌림 범위(38~62%)보다 깊어 이전 상승의 힘이 많이 약해졌습니다.':back>.382?'흔히 보는 되돌림 범위(38~62%) 안에 있습니다.':'되돌림이 얕아 장기 상승의 틀은 유지되고 있습니다.'}`)}
    else if(hi===q-1)add('up','장기 최고 수준','월말 종가 중 가장 높음',`${mon(MM[0])} 이후 월말 종가 가운데 지금이 가장 높습니다. 위쪽에 과거 매물이 없는 자리입니다.`);
    else if(lo>=q-3)add('down','장기 최저 수준',`고점보다 ${P(1-now/M[hi])} 낮음`,`${mon(MM[hi])} ${won(M[hi])}을 고점으로 점차 낮아져, 월말 종가의 최저점이 ${mon(MM[lo])}에 나왔습니다. 장기 하락이 끝났다는 신호는 아직 없습니다.`);
    else add('flat','장기 저점에서 회복 중',`저점보다 ${P(now/M[lo]-1)} 높음`,`월말 종가 기준으로 ${mon(MM[hi])} ${won(M[hi])}에서 ${mon(MM[lo])} ${won(M[lo])}까지 내린 뒤, 저점보다 ${P(now/M[lo]-1)} 올라와 있습니다. 고점까지는 ${P(M[hi]/now-1)} 더 올라야 합니다.`);
    add(now>y?'up':'down','12개월 평균 '+(now>y?'위':'아래'),`평균보다 ${P(Math.abs(now/y-1))} ${now>y?'높음':'낮음'}`,`최근 12개월의 평균은 ${won(y)}이고 지금 주가는 그보다 ${P(Math.abs(now/y-1))} ${now>y?'높습니다. 장기 흐름은 상승 쪽입니다.':'낮습니다. 장기 흐름은 하락 쪽으로 기울어 있습니다.'}`);
    const by=Array.from({length:12},()=>[]);for(let i=1;i<q-1;i++)by[+MM[i].slice(5)-1].push(M[i]/M[i-1]-1);
    const f=[];by.forEach((v,i)=>{if(v.length>=5){const u=v.filter(x=>x>0).length;if(u===v.length)f.push(`${i+1}월은 ${v.length}번 모두 올랐습니다`);else if(!u)f.push(`${i+1}월은 ${v.length}번 모두 내렸습니다`)}});
    if(f.length)add('flat','반복된 달',f.map(x=>x.replace(/은 .*모두 /,' 매번 ').replace('올랐습니다','상승').replace('내렸습니다','하락')).join(', '),f.join(', ')+'. 표본이 5~6번뿐이라 우연일 수 있으니 참고만 하세요.');
  }
  g='trend';let k=0;const mr=ret(M);for(let i=mr.length-1;i>=0&&mr[i]*mr[mr.length-1]>0;i--)k++;
  if(k>=3){const u=mr[mr.length-1]>0;add(u?'up':'down',`${k}개월 연속 ${u?'상승':'하락'}`,`모두 ${mv(now/M[q-1-k]-1)}`,`${mon(MM[q-1-k])}말 ${won(M[q-1-k])}에서 지금까지 매달 ${u?'올라':'내려'} 모두 ${mv(now/M[q-1-k]-1)}했습니다. 이번 달은 아직 끝나지 않은 값입니다.`)}

  // 한 줄 결론
  const pk=c.indexOf(Math.max(...c)),dd=1-now/c[pk],t=score>=2?1:score<=-2?-1:0;
  const ph=t>0?(dd>.15?'최근 반등 흐름이 나타나고 있습니다':'상승 흐름이 이어지고 있습니다'):t<0?'하락 흐름이 이어지고 있습니다':'뚜렷한 방향 없이 움직이고 있습니다';
  const head=dd>.15?`${day(D[pk])} 고점에서 ${P(dd)} 내려온 뒤 ${ph}`:dd>.03?`${day(D[pk])} 고점보다 ${P(dd)} 낮은 자리에서 ${ph}`:`최근 9개월 고점 부근에서 ${ph}`;
  return{head:head+'.',trend:t,items:it,piv:piv.map(p=>({...p,i:p.i+s})),th};
}
return{run,ma,won,P,day,mon,sd,ret,mv};
})();
if(typeof module!=='undefined')module.exports=A;
