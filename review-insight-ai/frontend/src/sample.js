// 시연용 가상 데이터. 실제 고객·브랜드·판매 실적이 아니며 저장소(DB)에는 들어가지 않는다.
import { analyze } from './engine'
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
const T = {
  보습: ['바르고 자도 아침까지 촉촉해요', '속건조가 잡히는 느낌이에요', '수분감이 가득해서 당김 없이 편안해요', '겨울인데도 보습력이 좋아요', '쫀쫀하게 채워줘서 볼이 덜 트네요'],
  순함: ['민감성 피부에도 순하게 맞아요', '예민한 날에 발라도 자극이 없어요', '트러블 없이 잘 쓰고 있어요', '저자극이라 온 가족이 같이 써요', '붉은기가 진정되는 것 같아요'],
  발림: ['발림성이 부드러워요', '산뜻하게 마무리돼요', '끈적이지 않아서 메이크업 전에 쓰기 좋아요', '매끄럽게 펴 발려요', '여러 번 덧발라도 밀림이 없어요'],
  흡수: ['흡수가 빨라요', '바르자마자 금방 스며들어요', '흡수도 빨라서 바쁜 아침에 딱이에요'],
  효과: ['2주 쓰니 톤이 밝아졌어요', '피부결이 정돈된 느낌이에요', '은은하게 윤기가 돌아요', '잡티가 옅어진 것 같아요', '톤업이 자연스러워서 화장 안 해도 돼요'],
  지속: ['저녁까지 무너지지 않아요', '지속력이 좋아서 덧바를 일이 적어요', '하루 종일 보송해요'],
  향: ['향이 은은해서 기분 좋아요', '향도 좋아요'],
  가성비: ['이 가격에 이 정도면 가성비 최고예요', '가격 대비 만족스러워요', '할인할 때 사니 저렴하게 잘 샀어요', '가격도 착해요'],
  디자인: ['디자인이 깔끔해서 화장대에 두기 좋아요', '용기가 고급스러워서 선물하기 좋아요', '패키지가 세련됐어요'],
  편리: ['원터치 뚜껑이라 편해요', '가방에 넣고 다니기 편리해요', '한 손으로 쓰기 간편해요'],
  배송: ['배송이 빨라요', '주문하고 다음날 도착했어요', '배송도 빠르고 상태도 멀쩡했어요'],
  포장: ['포장이 꼼꼼해요', '안전하게 포장돼서 왔어요'],
  구성: ['샘플도 챙겨주셔서 감사해요', '구성이 알차요', '용량이 넉넉해서 오래 써요'],
  트러블: ['사흘 쓰니 턱에 트러블이 올라왔어요', '좁쌀이 생겨서 사용을 멈췄어요', '볼에 뾰루지가 났어요'],
  자극: ['바르면 볼이 따가워요', '눈가에 닿으면 눈이 시려요', '바르고 나서 화끈거려요', '예민한 피부에는 자극이 있어요'],
  용기: ['펌프가 고장나서 내용물이 안 나와요', '펌프가 뻑뻑해서 여러 번 눌러야 해요', '뚜껑 틈으로 내용물이 새서 왔어요', '세 번 쓰고 펌프가 헛돌아요', '뚜껑이 깨져서 도착했어요'],
  건조: ['오후만 되면 다시 건조해져요', '시간이 지나면 속당김이 있어요', '겨울에 쓰기에는 보습이 부족해요'],
  끈적: ['마무리가 끈적여서 머리카락이 붙어요', '지성 피부에는 번들거려요', '유분이 많아서 여름엔 못 쓰겠어요'],
  백탁: ['백탁이 심해서 목이랑 색이 달라요', '파운데이션이랑 같이 쓰면 밀려요', '때처럼 뭉쳐서 나와요', '건조한 부위가 하얗게 뜨네요'],
  향불만: ['향이 너무 강해요', '인공적인 향이 오래 남아요', '향이 독해서 머리가 아파요'],
  무효과: ['한 통 다 썼는데 효과는 잘 모르겠어요', '기대했던 것보다 변화가 없어요', '한 달째인데 효과가 미미해요'],
  가격: ['가격이 부담돼요', '양에 비해 비싸요', '최근에 가격이 올라서 망설여져요'],
  용량: ['양이 적어서 금방 써요', '한 달도 안 돼서 다 쓸 만큼 용량이 적어요'],
  지연: ['배송이 늦었어요', '일주일이나 걸려서 받았어요', '배송이 너무 늦어서 여행 전에 못 받았어요'],
  포장불만: ['포장이 허술해서 상자가 찌그러졌어요', '완충재도 없이 왔어요'],
  응대: ['문의해도 답변이 없어요', '교환이 안 된다고만 해요', '고객센터 답변이 늦어요'],
  사용불편: ['양 조절이 어려워요', '스패출러로 덜어 쓰기 번거로워요', '입구가 넓어서 쓰기 불편해요'],
  W리필: ['리필도 나오면 좋겠어요', '대용량으로도 출시해 주세요'], W무향: ['무향 버전도 있었으면 해요', '향 없는 제품으로도 나왔으면 좋겠어요'],
  W미니: ['여행용 미니 사이즈가 있으면 좋겠어요', '스틱 타입도 나왔으면 해요', '휴대용으로 작은 사이즈도 출시해 주세요'],
  W용기: ['튜브 용기로 바꿔주세요', '펌프를 개선해 주시면 좋겠어요', '에어리스 용기로 바뀌었으면 좋겠어요'],
  W호수: ['호수가 더 다양하게 나왔으면 좋겠어요', '어두운 피부용 색상도 추가해 주세요'], W겨울: ['겨울용으로 고보습 버전이 있으면 좋겠어요'], W세트: ['앰플이랑 세트로 묶음 할인이 있으면 좋겠어요'],
}
const OPEN = ['', '', '두 통째 쓰는 중이에요. ', '친구가 권해서 샀어요. ', '첫 구매예요. ', '선물용으로 샀어요. ', '복합성 피부예요. ', '30대 건성이에요. ', '지성 피부라 고민하다 샀어요. ', '행사 때 주문했어요. ', '한 달 사용 후기예요. ', '엄마랑 같이 쓰고 있어요. ', '일주일 써봤어요. ']
const POS_END = ['', '', ' 재구매할게요.', ' 추천합니다.', ' 만족해요.', ' 다 쓰면 또 살래요.', ' 잘 쓰겠습니다.']
const NEG_END = ['', '', ' 아쉬워요.', ' 재구매는 안 할 것 같아요.', ' 실망했어요.', ' 다음엔 개선되길 기대할게요.']
const own = '모아베르', D = [
  { id: 's-cream', name: '수분 장벽 크림', brand: own, maker: '모아베르코스메틱', category: '크림', price: 28000, own: true, channels: ['자사몰', '오픈마켓 A', '뷰티 전문몰'], n: 250, opts: ['50ml', '80ml'], pos: { 보습: 9, 순함: 6, 흡수: 2, 향: 2, 디자인: 3, 배송: 3, 포장: 1, 가성비: 1 }, neg: { 용기: 7, 가격: 3, 끈적: 3, 사용불편: 2, 지연: 1, 향불만: 1 }, wish: ['W용기', 'W용기', 'W리필', 'W무향'], neg0: .2, rise: ['용기', 60, .2] , tr: [310, .031] },
  { id: 's-sun', name: '데일리 톤업 선크림', brand: own, maker: '모아베르코스메틱', category: '선케어', price: 22000, own: true, channels: ['자사몰', '오픈마켓 A', '오픈마켓 B'], n: 220, opts: ['50ml', '1+1 기획'], pos: { 발림: 7, 효과: 5, 가성비: 4, 편리: 3, 배송: 2, 구성: 2 }, neg: { 백탁: 7, 자극: 4, 건조: 3, 향불만: 1, 용량: 2 }, wish: ['W호수', 'W호수', 'W미니'], neg0: .29, rise: ['백탁', 0, 0], tr: [420, .038] },
  { id: 's-amp', name: '비타 글로우 앰플', brand: own, maker: '모아베르코스메틱', category: '세럼·앰플', price: 34000, own: true, channels: ['자사몰', '뷰티 전문몰'], n: 150, opts: ['30ml', '30ml 2개'], pos: { 효과: 9, 흡수: 5, 디자인: 3, 향: 2, 배송: 2 }, neg: { 자극: 5, 트러블: 3, 가격: 5, 용량: 4, 무효과: 2 }, wish: ['W리필', 'W세트', 'W무향'], neg0: .3, rise: ['자극', 0, 0], tr: [190, .022] },
  { id: 's-c1', name: '세라 베리어 크림', brand: '클리온랩', maker: '클리온랩', category: '크림', price: 32000, own: false, channels: ['오픈마켓 A', '뷰티 전문몰'], n: 210, opts: ['50ml', '100ml'], pos: { 보습: 8, 순함: 7, 포장: 3, 구성: 3, 편리: 3, 흡수: 2 }, neg: { 가격: 5, 끈적: 4, 향불만: 2, 지연: 2, 건조: 1 }, wish: ['W겨울', 'W미니'], neg0: .17, rise: ['가격', 0, 0], tr: [350, .035] },
  { id: 's-c2', name: '에어핏 선크림', brand: '클리온랩', maker: '클리온랩', category: '선케어', price: 19000, own: false, channels: ['오픈마켓 A', '오픈마켓 B'], n: 200, opts: ['50ml', '2개 세트'], pos: { 발림: 9, 가성비: 6, 지속: 4, 편리: 2, 배송: 3 }, neg: { 건조: 5, 용량: 3, 응대: 2, 자극: 1, 포장불만: 2 }, wish: ['W리필', 'W미니'], neg0: .16, rise: ['건조', 0, 0], tr: [460, .044] },
  { id: 's-c3', name: '비타C 데일리 세럼', brand: '티엘루나', maker: '티엘루나', category: '세럼·앰플', price: 29000, own: false, channels: ['뷰티 전문몰'], n: 110, opts: ['30ml'], pos: { 효과: 7, 가성비: 5, 순함: 3, 흡수: 3 }, neg: { 무효과: 5, 향불만: 3, 용기: 2, 지연: 2 }, wish: ['W용기', 'W세트'], neg0: .27, rise: ['무효과', 0, 0], tr: null },
]
const pad = n => String(n).padStart(2, '0')
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export function makeSample(now = new Date()) {
  const R = rng(20261), pick = a => a[Math.floor(R() * a.length)]
  const wpick = o => { let t = Object.values(o).reduce((a, b) => a + b, 0) * R(); for (const k in o) if ((t -= o[k]) <= 0) return k; return Object.keys(o)[0] }
  const HV = [1.2, .7, .4, .3, .3, .5, 1, 1.8, 2.4, 2.6, 2.7, 2.8, 3.4, 2.9, 2.6, 2.6, 2.7, 2.9, 3.1, 3.6, 4.6, 5.6, 5.2, 3], HC = [.9, .6, .5, .5, .5, .6, .8, .9, 1, 1.1, 1.05, 1, .9, .9, .95, .95, .95, .9, .95, 1.05, 1.2, 1.35, 1.25, 1]
  const reviews = [], traffic = [], seen = new Set()
  const products = D.map(({ id, name, brand, maker, category, price, own, channels }) => ({ id, name, brand, maker, category, price, own, channels, url: '', image: '', sample: true }))
  let seq = 0
  for (const p of D) for (let i = 0; i < p.n; i++) {
    const ago = Math.floor(Math.pow(R(), 1.35) * 182)
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, 0, Math.floor(R() * 60))
    let h = 0, t = R() * 60; while (h < 23 && (t -= HV[h]) > 0) h++
    dt.setHours(ago === 0 ? Math.min(h, now.getHours()) : h)
    const [rk, rd, rb] = p.rise, recent = rd && ago < rd
    const mood = R() < p.neg0 + (recent ? rb : 0) ? 'neg' : R() < .13 ? 'mix' : 'pos'
    const neg = () => recent && R() < .6 ? rk : wpick(p.neg)
    let parts = [], star
    if (mood === 'pos') { const a = wpick(p.pos); let b = wpick(p.pos); parts = a === b || R() < .3 ? [pick(T[a])] : [pick(T[a]), pick(T[b])]; star = R() < .7 ? 5 : 4 }
    else if (mood === 'neg') { const a = neg(); const b = neg(); parts = a === b || R() < .55 ? [pick(T[a])] : [pick(T[a]), pick(T[b])]; star = R() < .4 ? 1 : R() < .6 ? 2 : 3 }
    else { parts = [pick(T[wpick(p.pos)]), '다만 ' + pick(T[neg()])]; star = R() < .6 ? 3 : 4 }
    if (R() < .13) parts.push(pick(T[pick(p.wish)]))
    const content = pick(OPEN) + parts.join('. ') + '.' + pick(mood === 'pos' ? POS_END : mood === 'neg' ? NEG_END : [''])
    const author = 'U-' + Math.floor(R() * 1e12).toString(16).padStart(10, '0').slice(0, 10)
    if (seen.has(p.id + content + ymd(dt))) { i--; continue }
    seen.add(p.id + content + ymd(dt))
    reviews.push({ id: 'S' + (++seq), productId: p.id, date: ymd(dt), hour: dt.getHours(), content, rating: star, option: pick(p.opts), author, channel: pick(p.channels), likes: Math.floor(Math.pow(R(), 4) * 40), source: '샘플', a: analyze(content, star) })
  }
  for (const p of D) if (p.tr) for (let d = 0; d < 365; d++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d), wd = dt.getDay()
    const day = p.tr[0] * (wd === 0 || wd === 6 ? 1.18 : wd === 1 ? 1.06 : .97) * (1 + .12 * Math.sin(d / 19)) * (1 - d / 900)
    for (let h = 0; h < (d ? 24 : now.getHours()); h++) {
      const v = Math.round(day * HV[h] / 59 * (.75 + R() * .5)); let b = 0
      const cr = p.tr[1] * HC[h] * (p.id === 's-cream' && d < 60 ? .86 : 1)
      for (let i = 0; i < v; i++) if (R() < cr) b++
      traffic.push({ productId: p.id, date: ymd(dt), hour: h, views: v, orders: b })
    }
  }
  return { products, reviews, traffic }
}
