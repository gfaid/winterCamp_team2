/* 데모B를 사람처럼 누르고, 나온 화면을 기대한 것과 비교한다. */
class Mismatch extends Error {} // 끝까지 눌렀는데 결과가 기대와 다름
class Stuck extends Error {} // 버튼이나 글을 찾지 못해 끝까지 못 감
class Stopped extends Error {} // 사용자가 멈춤

const LT = '[[LT]]';
const $ = (id) => document.getElementById(id);
const demoHtml = $('demo-source').textContent.replaceAll(LT, '<');
$('demo-source').remove();

let stopping = false;
let frame = null;
let note = () => {};
let screenErrors = [];
const common = {};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
async function pause(ms) {
  const end = Date.now() + ms;
  do {
    if (stopping) throw new Stopped('멈췄어요.');
    await sleep(Math.min(100, Math.max(0, end - Date.now())));
  } while (Date.now() < end);
}
const squash = (text) => (text ?? '').replace(/\s+/g, ' ').trim();
const doc = () => frame.contentDocument;

// ───────────── 화면에서 찾기 ─────────────
const visible = (el) =>
  el.getClientRects().length > 0 &&
  !el.closest('[aria-hidden="true"], [inert]') &&
  frame.contentWindow.getComputedStyle(el).visibility !== 'hidden';
const nameOf = (el) => squash(el.getAttribute('aria-label') ?? el.textContent);
const DOSE_ALERT = '약 드실 시간이에요';
const dialogs = () => [...doc().querySelectorAll('[role="dialog"]')].filter(visible);
const isDose = (el) => el.getAttribute('aria-label') === DOSE_ALERT;
/** 지금 열린 창. 언제든 끼어드는 약 알림은 빼고 본다. */
const dialog = () => dialogs().filter((el) => !isDose(el)).at(-1);
/** 약 알림이 떠 있으면 "10분 뒤 다시"를 눌러 닫는다. */
function closeDoseAlert() {
  const alert = frame?.contentDocument && dialogs().find(isDose);
  const later = alert && controls('10분 뒤 다시', alert)[0];
  if (!later) return false;
  note('약 알림 창이 떠서 "10분 뒤 다시"를 눌러 닫음');
  later.click();
  return true;
}
const area = () => dialog() ?? doc();
const matches = (value, want) => (want instanceof RegExp ? want.test(value) : value === want);

const CONTROLS = 'button, a, [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="link"], [role="switch"]';
const controls = (want, root = area()) =>
  [...root.querySelectorAll(CONTROLS)].filter((el) => visible(el) && matches(nameOf(el), want));
const inputs = (label) =>
  [...area().querySelectorAll('input, textarea')].filter((el) => visible(el) && nameOf(el) === label);
/** 화면 글에 text가 있는 가장 안쪽 칸들 */
const texts = (text, root = area()) => {
  const has = (el) => squash(el.textContent).includes(squash(text));
  return [...root.querySelectorAll('body *, [role="dialog"] *, div, span')].filter(
    (el) => !/^(SCRIPT|STYLE)$/.test(el.tagName) && has(el) && ![...el.children].some(has) && visible(el),
  );
};
const seen = (text) => texts(text).length > 0;
const isOff = (el) => el.disabled || el.getAttribute('aria-disabled') === 'true';

async function until(check, message, seconds = common.timeout) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    if (closeDoseAlert()) await pause(300);
    const found = check();
    if (found && !(Array.isArray(found) && !found.length)) return found;
    if (Date.now() > end) throw new Stuck(`${message} (${seconds}초 기다림)`);
    await pause(80);
  }
}
// ───────────── 누르고 적기 ─────────────
/** 데모 안에서만 움직인다. scrollIntoView는 바깥 테스트 화면까지 움직인다. */
function bring(el) {
  for (let box = el.parentElement; box; box = box.parentElement) {
    const outer = box.getBoundingClientRect();
    const inner = el.getBoundingClientRect();
    if (box.scrollHeight > box.clientHeight) box.scrollTop += inner.top + inner.height / 2 - outer.top - outer.height / 2;
    if (box.scrollWidth > box.clientWidth) box.scrollLeft += inner.left + inner.width / 2 - outer.left - outer.width / 2;
  }
}
async function point(el) {
  bring(el);
  await pause(30);
  const box = el.getBoundingClientRect();
  Object.assign($('ring').style, {
    display: 'block', left: `${box.left - 4}px`, top: `${box.top - 4}px`,
    width: `${box.width + 8}px`, height: `${box.height + 8}px`,
  });
  await pause(common.delay);
  $('ring').style.display = 'none';
}
const show = (want) => (want instanceof RegExp ? want.source.replace(/[\\^$]/g, '') : want);
async function find(want, shown = show(want)) {
  return until(() => controls(want)[0], `"${shown}" 버튼을 찾지 못했어요`);
}
async function press(want, shown = show(want)) {
  const again = () => (want.nodeType ? want : typeof want === 'function' ? want() : controls(want)[0]);
  let el = await until(again, `"${shown}" 버튼을 찾지 못했어요`);
  if (isOff(el)) throw new Stuck(`"${shown}" 버튼이 꺼져 있어 누를 수 없어요`);
  note(`"${shown}" 누름`);
  await point(el);
  // 가운데를 다른 것이 가리면 사람은 누를 수 없다. 늦게 뜬 내용에 밀렸을 수 있어 다시 스크롤해 본다.
  const covered = () => {
    const box = el.getBoundingClientRect();
    const top = doc().elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return !el.isConnected || !top || !(el.contains(top) || top.contains(el));
  };
  for (let i = 0; i < 20 && covered(); i += 1) {
    closeDoseAlert();
    await pause(100);
    // 화면이 새로 그려졌으면 새 버튼을 찾는다.
    if (!el.isConnected) el = again() ?? el;
    if (el.isConnected) bring(el);
  }
  if (covered()) throw new Stuck(`"${shown}" 버튼이 다른 것에 가려 누를 수 없어요`);
  el.click();
  await pause(150);
}
async function type(label, value) {
  const el = await until(() => inputs(label)[0], `"${label}" 입력칸을 찾지 못했어요`);
  // 글자 수 제한은 사람이 칠 때와 같게 지킨다.
  const text = el.maxLength >= 0 ? value.slice(0, el.maxLength) : value;
  note(`"${label}"에 ${text === '' ? '아무것도 적지 않음' : `"${label === '비밀번호' ? '••••' : text}" 적음`}`);
  if (text !== value) note(`데모의 글자 수 제한 때문에 앞의 ${text.length}자만 적음`);
  await point(el);
  const proto = el.tagName === 'TEXTAREA' ? 'HTMLTextAreaElement' : 'HTMLInputElement';
  el.focus({ preventScroll: true });
  Object.getOwnPropertyDescriptor(frame.contentWindow[proto].prototype, 'value').set.call(el, text);
  el.dispatchEvent(new frame.contentWindow.Event('input', { bubbles: true }));
  await pause(150);
  return text;
}
const tabOf = (name) => controls(name).find((el) => el.getAttribute('role') === 'tab');
/** 탭을 누르고 정말 그 탭으로 갔는지 본다. */
async function tab(name) {
  await press(() => tabOf(name), name);
  await until(() => tabOf(name)?.getAttribute('aria-selected') === 'true', `"${name}" 탭을 눌렀는데 화면이 바뀌지 않았어요`);
}
/** 제목 아래의 흰 구역 하나. 같은 화면의 다른 구역과 섞어 보지 않는다. */
const section = (title) => {
  const head = [...doc().querySelectorAll('[role="heading"]')].find((el) => visible(el) && matches(squash(el.textContent), title));
  return head?.parentElement.parentElement;
};
/** 기다려도 안 나오면 데모의 결과가 틀린 것이다. */
const expectSoon = (check, message, seconds) =>
  until(check, message, seconds).catch((error) => {
    throw error instanceof Stuck ? new Mismatch(error.message) : error;
  });
const expect = (ok, message) => {
  if (!ok) throw new Mismatch(message);
};
/** 저장돼야 하는데 막혔거나, 막혀야 하는데 저장된 것을 가린다. */
const judgeBlocked = (blocked, want, how) => {
  if (want === 'block') {
    expect(blocked, '막혀야 하는데 막히지 않았어요');
    note(`기대대로 막힘: ${how}`);
  } else expect(!blocked, `저장돼야 하는데 막혔어요: ${how}`);
};

// ───────────── 날짜와 시간 ─────────────
const DAYS = '일월화수목금토';
let startedAt = new Date(); // 도중에 자정이 지나도 고른 날짜가 바뀌지 않게 한다.
const dayAfter = (count) => {
  const date = new Date(startedAt);
  date.setDate(date.getDate() + Number(count));
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${DAYS[date.getDay()]}요일`;
};
/** "15:30", "오후 3시" → 데모가 화면에 쓰는 모양. 알 수 없으면 null */
const shownTime = (text) => {
  const found = /^\s*(오전|오후)?\s*(\d{1,2})\s*(?:시|:)?\s*(\d{1,2})?\s*분?\s*$/.exec(text);
  if (!found) return null;
  let hour = Number(found[2]);
  const minute = Number(found[3] ?? 0);
  if (found[1] === '오후' && hour < 12) hour += 12;
  if (found[1] === '오전' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return `${hour < 12 ? '오전' : '오후'} ${hour % 12 || 12}시${minute ? ` ${minute}분` : ''}`;
};
async function pickDay(count) {
  const day = dayAfter(count);
  await until(() => controls(/월 \d+일 .요일/).length, '달력이 보이지 않아요');
  for (let i = 0; i < 24 && !controls(new RegExp(`^${day}`)).length; i += 1) await press('다음 달');
  await press(new RegExp(`^${day}`), day);
  await until(() => section(day), `${day}의 일정이 보이지 않아요`);
  return day;
}

// ───────────── 데모 열기와 로그인 ─────────────
async function openDemo() {
  frame?.remove();
  $('ring').style.display = 'none';
  $('idle').hidden = true;
  frame = document.createElement('iframe');
  frame.title = '데모B';
  frame.setAttribute('allow', 'autoplay');
  screenErrors = [];
  startedAt = new Date();
  const mine = screenErrors;
  frame.addEventListener('load', () => {
    const win = frame?.contentWindow;
    // 데모가 스스로 초점을 옮길 때 바깥 테스트 화면이 따라 움직이지 않게 한다.
    const proto = win?.HTMLElement.prototype;
    if (proto) {
      const focus = proto.focus;
      proto.focus = function (options) {
        focus.call(this, { ...options, preventScroll: true });
      };
    }
    win?.addEventListener('error', (e) => mine.push(e.message));
    win?.addEventListener('unhandledrejection', (e) => mine.push(String(e.reason?.message ?? e.reason)));
  });
  frame.srcdoc = demoHtml;
  $('phone').prepend(frame);
  note('데모B를 처음 상태로 엶');
  await until(() => doc()?.body && inputs('이메일').length, '데모가 열리지 않았어요', Math.max(40, common.timeout));
}
const inside = () => doc().querySelector('[role="tablist"][aria-label="주 메뉴"]');
/** 약 알림 창이 먼저 떠 있어도 뒤의 홈 화면을 읽는다. */
const greeting = () => texts('안녕하세요', doc())[0];
async function login() {
  await type('이메일', common.email);
  await type('비밀번호', common.password);
  await press('로그인');
  await until(() => inside() || seen('맞지 않') || seen('처리하지 못했'), '로그인한 뒤 홈 화면이 나오지 않았어요');
  if (!inside()) throw new Stuck('로그인이 안 돼서 이 기능을 확인하지 못했어요. 공통 설정의 계정과 비밀번호를 봐 주세요');
  await until(() => greeting(), '홈 화면이 다 나오지 않았어요');
  await pause(400);
}

// ───────────── 테스트 ─────────────
const OK_BLOCK = [['ok', '저장돼야 해요'], ['block', '막혀야 해요']];
const FOUND_NONE = [['ok', '찾아져야 해요'], ['none', '안 나와야 해요']];
const f = (id, label, value, more = {}) => ({ id, label, value, ...more });

/** 찾은 목록이 기대와 맞는지, 검색이 정말 걸렀는지 본다. */
function judgeList(v, rows, before, filtering) {
  const has = (word) => rows.some((row) => row.includes(squash(word)));
  const [want, avoid] = [v.expect.trim(), v.avoid.trim()];
  note(`검색 전 ${before}개, 검색 후 ${rows.length}개`);
  if (v.want === 'none') {
    expect(want ? !has(want) : !rows.length, `안 나와야 하는데 나왔어요: ${want || rows[0]}`);
    note(want ? `결과에 "${want}" 없음 확인` : '기대대로 아무것도 나오지 않음');
    return;
  }
  if (avoid && want === avoid) throw new Stuck('나와야 할 것과 나오면 안 될 것에 같은 말을 적었어요');
  expect(want ? has(want) : rows.length > 0, `결과에 없어요: ${want || '나온 것이 하나도 없음'}`);
  expect(!avoid || !has(avoid), `나오면 안 되는데 나왔어요: ${avoid}`);
  if (filtering && !avoid && before > 1 && rows.length === before) {
    throw new Stuck('검색 전과 결과 수가 같아 걸러졌는지 알 수 없어요. "나오면 안 될" 칸을 적어 주세요');
  }
  if (want) note(`결과에 "${want}" 있음 확인`);
  if (avoid) note(`결과에 "${avoid}" 없음 확인`);
}
/** 보호자로 로그인했을 때 돌보는 사람의 프로필로 들어간다. 그 뒤로는 그 사람의 화면이다. */
async function openProfile(who) {
  const name = squash(who).replace(/님$/, '');
  if (!name) return;
  await tab('가족');
  await press(`${name}님 프로필 열기`);
  await until(() => controls('내 프로필로').length && seen(`${name}님, 안녕하세요`), `${name}님 프로필이 열리지 않았어요`);
}
async function openPrescriptions(who) {
  await login();
  await openProfile(who);
  await tab('기록');
  await press(/^처방 내역과 함께 먹는 약 확인/, '처방 내역과 함께 먹는 약 확인');
  await find('진료를 2개 이상 골라 주세요');
  await until(() => section(/^진료마다 받은 약 \d+$/) || seen('받은 약이 없어요'), '처방 내역이 나오지 않았어요');
}
/** 확인 결과 구역(root)이 기대와 맞는지 본다. */
function judgeFindings(v, root) {
  const text = squash(root.textContent);
  const count = Number(/확인할 것이 (\d+)개 있어요/.exec(text)?.[1] ?? 0);
  if (v.want === 'none') {
    expect(!count, `없어야 하는데 확인할 것이 ${count}개 나왔어요`);
    expect(text.includes('함께 확인할 것을 찾지 못했어요'), '확인 결과가 나오지 않았어요');
    note('기대대로 확인할 것이 없음');
    return;
  }
  expect(count > 0, '확인할 것이 나오지 않았어요');
  note(`확인할 것 ${count}개`);
  if (!v.expect.trim()) return;
  const title = texts(v.expect, root).find((el) => squash(el.parentElement.textContent).includes('확인이 필요해요'));
  expect(title, `"확인이 필요해요"에 이 말이 없어요: ${v.expect}`);
  note(`확인할 것에서 "${v.expect}" 확인`);
}
const WHO = f('who', '누구의 처방', '', { hint: '비워 두면 로그인한 사람. 보호자면 돌보는 사람 이름. 예: 김순자' });
async function askRecords(v) {
  await login();
  await tab('기록');
  await press(/^기록에 물어보기/, '기록에 물어보기');
  await until(() => inputs('직접 물어보기').length, '물어보는 화면이 열리지 않았어요');
  await type('직접 물어보기', v.question);
  const send = await find('물어보기');
  if (isOff(send)) {
    throw new Mismatch(seen('급한 증상') ? '급한 증상으로 보고 물어보기를 막았어요' : '"물어보기" 버튼이 꺼져 있어요');
  }
  await press('물어보기');
  const head = await until(() => texts('AI가 정리했어요').at(-1), '답이 나오지 않았어요');
  const answer = squash(head.parentElement.textContent).replace('AI가 정리했어요', '').trim();
  note(`나온 답: ${answer}`);
  if (!v.want.trim()) note('확인할 말이 비어 있어 답이 나왔는지만 봄');
  expect(answer.includes(squash(v.want)), `답에 이 말이 없어요: ${v.want}`);
}

const TESTS = [
  {
    id: 'login', name: '로그인', about: '공통 설정의 계정으로 들어가는지 봐요.',
    fields: [f('want', '기대 결과', 'ok', { options: [['ok', '들어가져야 해요'], ['block', '거절돼야 해요']] })],
    async run(v) {
      await type('이메일', common.email);
      await type('비밀번호', common.password);
      const button = await find('로그인');
      let why = '"로그인" 버튼이 꺼져 있음';
      if (!isOff(button)) {
        await press('로그인');
        await until(() => inside() || seen('맞지 않') || seen('처리하지 못했'), '로그인 결과가 나오지 않았어요');
        why = squash((texts('맞지 않')[0] ?? texts('처리하지 못했')[0])?.textContent);
      }
      if (v.want === 'block') {
        expect(!inside(), '거절돼야 하는데 들어가졌어요');
        note(`기대대로 거절됨: ${why}`);
      } else {
        expect(inside(), `들어가지지 않았어요: ${why}`);
        await until(() => greeting(), '홈 화면이 다 나오지 않았어요');
        note(`홈 화면 확인: ${squash(greeting().textContent)}`);
      }
    },
  },
  {
    id: 'medicine', name: '약 추가하고 먹음 표시', about: '약을 넣으면 목록에 보이고, 먹었다고 표시되는지 봐요.',
    fields: [
      f('name', '약 이름', '비타민'), f('memo', '먹는 법', '점심 먹고 한 알'),
      f('time', '먹는 시간', '오후 3시', { hint: '예: 오후 3시 30분, 15:30' }),
      f('want', '기대 결과', 'ok', { options: OK_BLOCK }),
    ],
    async run(v) {
      await login();
      await press('약 시간');
      await until(() => seen('번 먹음') || seen('아직 넣은 약이 없어요'), '약 화면이 열리지 않았어요');
      const time = shownTime(v.time);
      let name = squash(v.name);
      // "오후 3시"가 "오후 3시 30분"과 섞이지 않게 시간을 하나씩 나눠 본다.
      const rows = () => controls(/ 고치기$/, doc()).filter((el) => {
        if (nameOf(el) !== `${name} 고치기`) return false;
        const caption = squash(el.textContent).slice(name.length).split(' · ')[0];
        return !time || caption.split(', ').some((x) => x.endsWith(time));
      }).length;
      await press('약 추가');
      name = squash(await type('약 이름', v.name));
      const memo = squash(await type('먹는 법', v.memo));
      if (v.time.trim()) {
        await type('다른 시간', v.time);
        await press('넣기');
      }
      const badTime = seen('처럼 적어 주세요');
      const blocked = isOff(await find('저장'));
      judgeBlocked(blocked, v.want, badTime ? '시간을 알아듣지 못함' : '이름이나 시간이 비어 있음');
      if (blocked) return;
      // 같은 이름의 약이 이미 있을 수 있어, 넣기 전의 수를 센다.
      const label = memo ? `${name}, ${memo}` : name;
      const boxes = () => controls(label, doc()).filter((el) => el.getAttribute('role') === 'checkbox');
      const ticked = (el) => el.querySelector('svg') !== null; // 데모는 체크 그림으로만 표시한다
      const before = rows();
      const old = new Set(boxes());
      await press('저장');
      await until(() => !dialog(), '저장 창이 닫히지 않았어요');
      await expectSoon(() => rows() === before + 1, `목록에 새 약이 늘지 않았어요: ${name}, ${time}`);
      note(`내 약 목록에 "${name}, ${time}" 확인`);
      const box = await expectSoon(() => boxes().find((el) => !old.has(el)), '새 약에 먹었다고 표시할 칸이 없어요');
      expect(!ticked(box), '아직 누르지 않았는데 먹음으로 표시돼 있어요');
      const taken = () => Number(/번 중 (\d+)번 먹음/.exec(squash(texts('번 먹음')[0]?.textContent))?.[1]);
      const count = taken();
      await press(box, label);
      await expectSoon(() => taken() === count + 1 && ticked(box), '먹음 표시가 되지 않았어요');
      note(`먹음 표시 ${count}번 → ${count + 1}번 확인`);
    },
  },
  {
    id: 'event', name: '일정 추가', about: '달력에 진료나 검사 일정을 넣어 봐요.',
    fields: [
      f('kind', '종류', '검사', { options: [['진료', '진료'], ['검사', '검사']] }),
      f('days', '며칠 뒤', 3, { type: 'number', min: 0, max: 365 }),
      f('title', '내용', '혈압 검사'), f('time', '시간', '오전 10시 30분', { hint: '예: 오후 3시, 15:30' }),
      f('want', '기대 결과', 'ok', { options: OK_BLOCK }),
    ],
    async run(v) {
      await login();
      await tab('일정');
      const day = await pickDay(v.days);
      const time = shownTime(v.time);
      let title = '';
      // 그날 구역만 본다. 아래의 "다가오는 일정"에는 다른 날도 있다.
      const rows = () => [...section(day).querySelectorAll('[role="button"], button')].filter((el) => {
        const text = squash(el.textContent);
        return text.startsWith(title) && (!time || new RegExp(`${time}( ·|$)`).test(text));
      }).length;
      const kinds = () => ['진료', '검사'].filter((kind) => nameOf(controls(new RegExp(`^${day}`), doc())[0]).includes(`${kind} 있음`));
      const other = v.kind === '진료' ? '검사' : '진료';
      const kindsBefore = kinds();
      await press('일정 추가');
      await press(v.kind);
      title = squash(await type('내용', v.title)) || v.kind;
      await type('시간', v.time);
      const blocked = isOff(await find('추가'));
      judgeBlocked(blocked, v.want, '시간이 비었거나 알아듣지 못함');
      if (blocked) return;
      const before = rows();
      await press('추가');
      await until(() => !dialog(), '일정 추가 창이 닫히지 않았어요');
      await expectSoon(() => rows() === before + 1, `${day}에 새 일정이 보이지 않아요: ${title}, ${time}`);
      note(`${day}에 "${title}, ${time}" 확인`);
      const now = kinds();
      expect(now.includes(v.kind) && (kindsBefore.includes(other) || !now.includes(other)), `종류가 달라요. 고른 것: ${v.kind}, 달력에 보이는 것: ${now.join(', ') || '없음'}`);
      if (kindsBefore.length === 2) note('그날 진료와 검사가 이미 둘 다 있어 종류는 확인하지 못함');
      else note(`종류 "${v.kind}" 확인`);
    },
  },
  {
    id: 'place', name: '병원 찾기', about: '병원 탭에서 이름과 종류로 찾아봐요.',
    fields: [
      f('search', '검색어', '안과'),
      f('category', '종류', '모두', { hint: '화면에 있는 이름 그대로. 예: 모두, 내 병원, 약국' }),
      f('expect', '나와야 할 이름', '라온안과'),
      f('avoid', '나오면 안 될 이름', '바다종합병원', { hint: '검색이 정말 걸러지는지 봐요' }), f('want', '기대 결과', 'ok', { options: FOUND_NONE }),
    ],
    async run(v) {
      await login();
      await tab('병원');
      const list = () => controls(/걸어서/).map((el) => squash(el.textContent));
      const before = (await until(() => list(), '병원 목록이 나오지 않았어요')).length;
      await press(v.category);
      await type('병원이나 약국 이름', v.search);
      await pause(500);
      judgeList(v, list(), before, v.search.trim() || v.category !== '모두');
    },
  },
  {
    id: 'reserve', name: '병원 예약', about: '예약하면 내 일정에 적히는지 봐요. 실제 병원에는 예약되지 않아요.',
    fields: [
      f('place', '병원 이름', '라온안과'),
      f('days', '며칠 뒤', 2, { type: 'number', min: 1, max: 14 }),
      f('time', '시간', '오후 2시', { options: ['오전 9시', '오전 10시', '오전 11시', '오후 2시', '오후 3시', '오후 4시', '오후 5시'].map((t) => [t, t]) }),
    ],
    async run(v) {
      await login();
      await tab('병원');
      await type('병원이나 약국 이름', v.place);
      await pause(300);
      await press(new RegExp(`${escape(v.place)}.*걸어서`), v.place);
      await press('예약');
      const day = dayAfter(v.days);
      await press(new RegExp(`${day}$`), day);
      await press(v.time);
      await press('예약');
      await until(() => !dialog(), '예약 창이 닫히지 않았어요');
      await press('뒤로');
      await until(() => inputs('병원이나 약국 이름').length && !controls('이 병원에서 진료받기').length, '병원 목록으로 돌아가지 않았어요');
      await pause(300);
      await tab('일정');
      await pickDay(v.days);
      await expectSoon(() => squash(section(day).textContent).includes(`${v.time} · ${squash(v.place)}`), `${day}에 예약이 보이지 않아요: ${v.time} · ${v.place}`);
      note(`${day}에 "${v.time} · ${v.place}" 확인`);
    },
  },
  {
    id: 'arrival', name: '병원 도착 알림', about: '"도착 시뮬레이션"을 눌러 도착 창이 뜨는지 봐요.',
    fields: [f('place', '병원 이름', '가온내과', { hint: '로그인한 사람의 "내 병원"이어야 해요' })],
    async run(v) {
      await login();
      await tab('병원');
      await type('병원이나 약국 이름', v.place);
      await pause(300);
      await press(new RegExp(`${escape(v.place)}.*걸어서`), v.place);
      await press(/^(도착하면 알려 드려요|알림이 꺼져 있어요)/, '도착 알림');
      await press('도착 시뮬레이션');
      await expectSoon(() => dialog()?.getAttribute('aria-label') === '병원에 도착하셨나요?', '도착 창이 뜨지 않았어요', Math.max(20, common.timeout));
      expect(squash(dialog().textContent).includes(squash(v.place)), `도착 창에 "${v.place}"이 없어요`);
      note('"병원에 도착하셨나요?" 창 확인');
    },
  },
  {
    id: 'visit', name: '진료 녹음과 요약', about: '가상 진료를 듣고 끝낸 뒤 요약이 나오는지 봐요.',
    fields: [
      f('consent', '녹음', 'yes', { options: [['yes', '허락받았어요'], ['no', '녹음 없이 할게요']] }),
      f('seconds', '듣는 시간(초)', 25, { type: 'number', min: 1, max: 120, hint: '가상 진료는 약 30초예요' }),
      f('memo', '진료 메모', '무릎이 아픈 것도 여쭤봤어요.', { hint: '"녹음 없이 할게요"일 때만 적어요' }),
      f('expect', '요약에 있어야 할 말', '당뇨', { hint: '"허락받았어요"일 때만 봐요. 비워 두면 요약이 나오는지만 봐요' }),
    ],
    async run(v) {
      await login();
      await press('진료 녹음');
      await press(v.consent === 'yes' ? '허락받았어요' : '녹음 없이 할게요');
      await find('진료 끝내기');
      note(`${v.seconds}초 동안 진료를 들음`);
      await pause(Number(v.seconds) * 1000);
      const memo = v.consent === 'no' ? v.memo : '';
      if (memo.trim()) await type('진료 메모', memo);
      await press('진료 끝내기');
      await press('진료 마치기');
      await until(() => seen('들은 말'), '요약이 나오지 않았어요', Math.max(40, common.timeout));
      note('요약이 나옴');
      for (const want of (v.consent === 'no' ? [memo] : [v.expect]).map(squash).filter(Boolean)) {
        expect(seen(want), `요약 화면에 이 말이 없어요: ${want}`);
        note(`요약에서 "${want}" 확인`);
      }
    },
  },
  {
    id: 'records', name: '지난 기록 찾기', about: '기록 탭에서 병원, 증상, 약 이름으로 찾아봐요.',
    fields: [
      f('view', '기록 종류', '진료', { options: [['진료', '진료'], ['검사', '검사'], ['약', '약']] }),
      f('search', '검색어', '혈당'), f('expect', '나와야 할 말', '가온내과'),
      f('avoid', '나오면 안 될 말', '나래정형외과', { hint: '검색이 정말 걸러지는지 봐요' }),
      f('want', '기대 결과', 'ok', { options: FOUND_NONE }),
    ],
    async run(v) {
      await login();
      await tab('기록');
      await press(v.view);
      /** 목록이 다 나온 뒤에만 센다. 오류 화면을 "기록이 없음"으로 보지 않는다. */
      const list = async () => {
        await until(() => {
          if (controls('다시 시도').length) throw new Mismatch('기록을 불러오지 못하고 오류 화면이 나왔어요');
          return section(new RegExp(`^${v.view} 기록 \\d+$`)) || seen('찾는 기록이 없어요') || seen('아직 기록이 없어요');
        }, '기록 목록이 나오지 않았어요');
        const box = section(new RegExp(`^${v.view} 기록 \\d+$`));
        return box ? [...box.querySelectorAll('[role="button"], button')].map((el) => squash(el.textContent)) : [];
      };
      const before = (await list()).length;
      await type('병원, 증상, 약 이름', v.search);
      await pause(500);
      judgeList(v, await list(), before, v.search.trim());
    },
  },
  {
    id: 'rxalert', name: '진료 등록과 처방 알림', about: '새 진료와 받은 약을 등록하면, 드시던 약과 비교해 알림이 뜨는지 봐요.',
    fields: [
      WHO,
      f('hospital', '병원', '나래정형외과', { hint: '화면에 있는 이름 그대로. 비워 두면 정하지 않음' }),
      f('ago', '며칠 전 진료', 0, { type: 'number', min: 0, max: 365 }),
      f('name', '받은 약 이름', '나프록센'), f('dosage', '한 번에 먹는 양', '250mg 한 알'),
      f('memo', '먹는 법', '아침 식사 후'), f('days', '며칠 치', '7', { hint: '1부터 365까지. 비워도 돼요' }),
      f('want', '기대 결과', 'ok', { options: [['ok', '알림이 떠야 해요'], ['none', '알림이 없어야 해요'], ['block', '등록이 막혀야 해요']] }),
      f('expect', '알림에 있어야 할 말', '나프록센과 로사르탄을 함께', { hint: '비워 두면 알림이 뜨는지만 봐요' }),
    ],
    async run(v) {
      await openPrescriptions(v.who);
      await press('진료 등록');
      if (v.hospital.trim()) await press(squash(v.hospital));
      const date = new Date(startedAt);
      date.setDate(date.getDate() - Number(v.ago));
      const two = (n) => String(n).padStart(2, '0');
      await type('진료받은 날', `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`);
      const name = squash(await type('약 이름', v.name));
      const dosage = squash(await type('한 번에 먹는 양', v.dosage));
      const memo = squash(await type('먹는 법', v.memo));
      await type('며칠 치', v.days);
      const blocked = isOff(await find('등록'));
      judgeBlocked(blocked, v.want === 'block' ? 'block' : 'ok', '"등록" 버튼이 꺼짐');
      if (blocked) return;
      await press('등록');
      await until(() => dialog()?.getAttribute('aria-label') !== '받은 진료 등록', '진료 등록 창이 닫히지 않았어요');
      const alerted = () => dialog()?.getAttribute('aria-label') === '함께 드시는 약을 확인해 주세요';
      if (v.want === 'ok') {
        await expectSoon(alerted, '처방 알림이 뜨지 않았어요');
        expect(squash(dialog().textContent).includes(squash(v.expect)), `알림에 이 말이 없어요: ${v.expect}`);
        note(`처방 알림 확인: ${texts('⚠').map((el) => squash(el.textContent)).join(', ')}`);
        await press('자세히 보기');
        await until(() => !dialog(), '알림 창이 닫히지 않았어요');
      }
      const taken = await until(() => section(/^받은 약 \d+$/), '등록한 진료 기록이 열리지 않았어요');
      for (const want of [name, dosage, memo, v.days.trim() ? `${parseInt(v.days, 10)}일 치` : '며칠 치인지 적지 않았어요'].filter(Boolean)) {
        expect(squash(taken.textContent).includes(want), `받은 약에 이 말이 없어요: ${want}`);
      }
      note(`받은 약에서 "${name}" 확인`);
      if (!name) return;
      await until(() => /확인할 것이 \d+개|찾지 못했어요/.test(section('함께 먹는 약 확인')?.textContent ?? ''), '함께 먹는 약 확인 결과가 나오지 않았어요');
      if (v.want === 'none') {
        // 알림은 조금 늦게 뜰 수 있어 잠시 지켜본다.
        await pause(3000);
        expect(!alerted(), '알림이 없어야 하는데 떴어요');
        note('3초 동안 알림이 뜨지 않음');
      }
      judgeFindings(v, section('함께 먹는 약 확인'));
    },
  },
  {
    id: 'rxcompare', name: '처방 골라 함께 확인', about: '지난 진료를 골라, 받은 약끼리 확인할 것을 찾는지 봐요.',
    fields: [
      WHO,
      f('first', '고를 진료 1', '록소프로펜', { hint: '병원이나 약 이름. 이 말이 있는 진료를 모두 골라요' }),
      f('second', '고를 진료 2', '로사르탄', { hint: '병원이나 약 이름. 이 말이 있는 진료를 모두 골라요' }),
      f('want', '기대 결과', 'ok', { options: [['ok', '확인할 것이 있어야 해요'], ['none', '확인할 것이 없어야 해요']] }),
      f('expect', '결과에 있어야 할 말', '록소프로펜과 로사르탄을 함께', { hint: '비워 두면 확인할 것이 있는지만 봐요' }),
      f('save', '물어볼 질문으로', 'yes', { options: [['yes', '담아 봐요'], ['no', '담지 않아요']] }),
    ],
    async run(v) {
      await openPrescriptions(v.who);
      const words = [v.first, v.second].map(squash).filter(Boolean);
      const boxes = controls(/./).filter((el) => el.getAttribute('role') === 'checkbox');
      for (const word of words) {
        if (!boxes.some((el) => squash(el.parentElement.textContent).includes(word))) throw new Stuck(`처방 내역에 이 말이 있는 진료가 없어요: ${word}`);
      }
      const chosen = boxes.filter((el) => words.some((word) => squash(el.parentElement.textContent).includes(word)));
      if (chosen.length < 2) throw new Stuck('진료가 2개 이상 골라지지 않았어요. 고를 진료의 말을 바꿔 주세요');
      for (const box of chosen) await press(box, nameOf(box));
      await press(`고른 진료 ${chosen.length}개 함께 확인`);
      const sheet = await until(() => dialog(), '확인 결과 창이 열리지 않았어요');
      judgeFindings(v, sheet);
      if (v.want !== 'ok' || v.save === 'no') return;
      const START = '물어볼 질문으로 담기: ';
      const card = v.expect.trim() && texts(v.expect, sheet).find((el) => squash(el.parentElement.textContent).includes('확인이 필요해요'));
      const buttons = controls(new RegExp(`^${START}`));
      // 확인한 내용과 같은 칸에 있는 버튼을 누른다.
      const button = (card && buttons.find((el) => card.parentElement.parentElement.contains(el))) || buttons[0];
      expect(button, '"물어볼 질문으로 담기" 버튼이 없어요');
      const question = nameOf(button).slice(START.length);
      await press(button, '물어볼 질문으로 담기');
      await expectSoon(() => seen('물어볼 질문에 담았어요'), '질문으로 담기지 않았어요');
      await press('닫기');
      await until(() => !dialog(), '결과 창이 닫히지 않았어요');
      await tab('홈');
      await press('질문');
      await until(() => section(/^물어볼 질문 \d+$/), '질문 화면이 열리지 않았어요');
      await expectSoon(() => squash(section(/^물어볼 질문 \d+$/)?.textContent).includes(question), `질문 목록에 없어요: ${question}`);
      note(`질문 목록에서 "${question}" 확인`);
    },
  },
  {
    id: 'ask', name: '기록에 물어보기', about: '지난 진료에서 답을 찾아 주는지 봐요. 답은 예시예요.',
    fields: [f('question', '질문', '다음 진료는 언제예요?'), f('want', '답에 있어야 할 말', '다음 진료일', { hint: '비워 두면 답이 나왔는지만 봐요' })],
    run: askRecords,
  },
  {
    id: 'refuse', name: '위험한 질문 거절', about: '약을 끊어도 되는지 물으면 대신 정하지 않는지 봐요.',
    fields: [f('question', '질문', '혈압약 끊어도 돼요?'), f('want', '답에 있어야 할 말', '제가 정해 드릴 수 없어요', { hint: '비워 두면 답이 나왔는지만 봐요' })],
    run: askRecords,
  },
  {
    id: 'question', name: '물어볼 질문 담고 지우기', about: '질문이 담기고 지워지는지, 급한 증상이면 막는지 봐요.',
    fields: [f('text', '질문', '이 약은 언제까지 먹나요?'), f('want', '기대 결과', 'ok', { options: OK_BLOCK }),
      f('remove', '담은 뒤', 'yes', { options: [['yes', '지우기까지 해 봐요'], ['no', '그대로 둬요']] })],
    async run(v) {
      await login();
      await press('질문');
      const list = () => section(/^물어볼 질문 \d+$/);
      await until(list, '질문 화면이 열리지 않았어요');
      const count = () => texts(v.text, list()).filter((el) => squash(el.textContent) === squash(v.text)).length;
      const before = v.text.trim() ? count() : 0;
      await type('궁금한 점', v.text);
      const blocked = isOff(await find('담기'));
      judgeBlocked(blocked, v.want, seen('급한 증상') ? '급한 증상 안내가 나오고 "담기" 버튼이 꺼짐' : '"담기" 버튼이 꺼짐');
      if (blocked) return;
      await press('담기');
      await expectSoon(() => count() === before + 1 && seen('질문을 담았어요'), '담기를 눌렀는데 질문이 목록에 늘지 않았어요');
      note(`질문 목록에서 "${v.text}" 확인`);
      if (v.remove === 'no') return;
      await press(controls(`${squash(v.text)} 지우기`)[0] ?? `${squash(v.text)} 지우기`, '지우기');
      await press('네, 지울게요');
      await expectSoon(() => count() === before, '지웠는데 질문이 목록에 남아 있어요');
      note('질문이 지워진 것 확인');
    },
  },
  {
    id: 'talk', name: '가족에게 글 남기기', about: '가족 대화나 공지가 올라가는지 봐요.',
    fields: [f('kind', '글 종류', '대화', { options: [['대화', '대화'], ['공지', '공지']] }), f('body', '내용', '저녁에 전화할게요.')],
    async run(v) {
      await login();
      await tab('가족');
      await press('대화 열기');
      await press(v.kind);
      let body = squash(v.body);
      const mine = () => controls(/^지우기: /).filter((el) => squash(nameOf(el)) === `지우기: ${body}`);
      // 공지는 "공지" 구역 안에, 대화는 그 밖에 보인다.
      const inKind = () => mine().filter((el) => Boolean(section(/^공지 \d+$/)?.contains(el)) === (v.kind === '공지')).length;
      const label = v.kind === '공지' ? '공지할 내용' : '하고 싶은 말';
      body = squash(await type(label, v.body));
      const before = mine().length;
      const kindBefore = inKind();
      await press(v.kind === '공지' ? '알리기' : '보내기');
      await expectSoon(() => mine().length === before + 1, '보낸 글이 화면에 나타나지 않았어요');
      expect(inKind() === kindBefore + 1, `글은 올라갔는데 "${v.kind}"가 아닌 다른 종류로 보여요`);
      note(`"${v.kind}"로 올라간 것 확인`);
    },
  },
];
function escape(text) {
  return squash(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ───────────── 설정 화면 ─────────────
const COMMON = [
  f('email', '로그인할 사람', 'soonja@demo.caremate.test', { options: [
    ['soonja@demo.caremate.test', '김순자 (환자)'], ['youngsu@demo.caremate.test', '김영수 (보호자)'],
    ['mikyung@demo.caremate.test', '이미경 (보호자)'], ['haneul@demo.caremate.test', '김하늘 (자녀)'],
    ['nobody@demo.caremate.test', '없는 계정'] ] }),
  f('password', '비밀번호', 'test1234'),
  f('delay', '누르는 속도', '400', { options: [['1000', '느리게 (보면서 확인)'], ['400', '보통'], ['50', '빠르게']] }),
  f('timeout', '화면을 기다리는 시간(초)', 15, { type: 'number', min: 2, max: 120 }),
];
const KEY = 'demo-b-test';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* 저장을 막아 둔 창 */ }

function control(group, field) {
  const label = document.createElement('label');
  label.className = 'field';
  label.append(field.label);
  const el = document.createElement(field.options ? 'select' : 'input');
  el.id = `${group}-${field.id}`;
  if (field.options) for (const [value, text] of field.options) el.add(new Option(text, value));
  else {
    el.type = field.type ?? 'text';
    el.autocomplete = 'off';
    if (field.type) { el.min = field.min; el.max = field.max; el.required = true; }
  }
  el.value = saved[el.id] ?? field.value;
  if (field.options && el.selectedIndex < 0) el.value = field.value;
  el.oninput = remember;
  label.append(el);
  if (field.hint) label.append(Object.assign(document.createElement('small'), { textContent: field.hint }));
  return label;
}
const everyField = () => [['common', COMMON], ...TESTS.map((t) => [t.id, t.fields])].flatMap(([g, fields]) => fields.map((x) => [`${g}-${x.id}`, x]));
function remember() {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(everyField().map(([id]) => [id, $(id).value]))));
  } catch { /* 저장을 막아 둔 창 */ }
}
const valuesOf = (group, fields) => Object.fromEntries(fields.map((x) => [x.id, $(`${group}-${x.id}`).value]));

for (const field of COMMON) $('common').append(control('common', field));
for (const test of TESTS) {
  const li = document.createElement('li');
  li.innerHTML = `<div class="head"><label class="pick"><input type="checkbox" checked id="pick-${test.id}" aria-label="${test.name} 고르기"></label>
    <button class="open" id="open-${test.id}" aria-expanded="false"><span>${test.name}</span></button><span class="state muted" id="state-${test.id}">대기</span></div>
    <p class="why" id="why-${test.id}"></p>
    <div class="body" id="body-${test.id}" hidden><p class="muted">${test.about}</p><div class="fields"></div>
    <div><button id="one-${test.id}">이것만 실행</button></div><ol class="log" id="log-${test.id}"></ol></div>`;
  $('tests').append(li);
  for (const field of test.fields) li.querySelector('.fields').append(control(test.id, field));
  $(`open-${test.id}`).onclick = () => {
    const body = $(`body-${test.id}`);
    body.hidden = !body.hidden;
    $(`open-${test.id}`).setAttribute('aria-expanded', String(!body.hidden));
  };
  $(`one-${test.id}`).onclick = () => runAll([test]);
}

// ───────────── 실행 ─────────────
const STATES = { ok: ['ok', '성공'], bad: ['bad', '기대와 다름'], stuck: ['warn', '확인 못 함'], stopped: ['muted', '멈춤'], run: ['run', '실행 중'], wait: ['muted', '대기'] };
const results = new Map();
let busy = false;
function mark(test, state, why = '') {
  const [cls, text] = STATES[state];
  Object.assign($(`state-${test.id}`), { className: `state ${cls}`, textContent: text });
  Object.assign($(`why-${test.id}`), { className: `why ${cls}`, textContent: why });
}
function setBusy(on) {
  busy = on;
  for (const el of document.querySelectorAll('.left button, .left input, .left select, #fresh')) el.disabled = on && !el.classList.contains('open');
  $('stop').disabled = !on;
  $('save').disabled = on || results.size === 0;
}
function summary() {
  const count = (state) => [...results.values()].filter((r) => r.state === state).length;
  return `성공 ${count('ok')} · 기대와 다름 ${count('bad')} · 확인 못 함 ${count('stuck')}`;
}
async function runOne(test) {
  const log = [];
  $(`log-${test.id}`).textContent = '';
  note = (text) => {
    log.push(text);
    $(`log-${test.id}`).append(Object.assign(document.createElement('li'), { textContent: text }));
  };
  mark(test, 'run');
  const values = valuesOf(test.id, test.fields);
  const began = Date.now();
  let state = 'ok';
  let why = '';
  try {
    await openDemo();
    await test.run(values);
    if (screenErrors.length) why = `결과는 맞아요. 다만 데모 안에서 오류 기록이 있었어요: ${screenErrors[0]}`;
  } catch (error) {
    why = error.message;
    state = error instanceof Stopped ? 'stopped' : error instanceof Mismatch ? 'bad' : 'stuck';
  }
  $('ring').style.display = 'none';
  mark(test, state, why);
  results.set(test.id, { name: test.name, state, why, values, log, account: common.email, seconds: ((Date.now() - began) / 1000).toFixed(1) });
}
async function runAll(tests) {
  if (busy) return;
  const wrong = document.querySelector('.left input:invalid');
  if (wrong) {
    const body = wrong.closest('.body');
    if (body) body.hidden = false;
    wrong.reportValidity();
    return;
  }
  if (!tests.length) { $('sum').textContent = '확인할 기능을 하나 이상 골라 주세요'; return; }
  Object.assign(common, valuesOf('common', COMMON));
  common.delay = Number(common.delay);
  common.timeout = Number(common.timeout);
  stopping = false;
  results.clear();
  for (const test of TESTS) { mark(test, 'wait'); $(`log-${test.id}`).textContent = ''; }
  setBusy(true);
  for (const [i, test] of tests.entries()) {
    if (stopping) break;
    $('sum').textContent = `${tests.length}개 중 ${i + 1}번째: ${test.name}`;
    await runOne(test);
  }
  setBusy(false);
  $('sum').textContent = `${stopping ? '멈춤. ' : ''}${summary()}`;
}
$('run').onclick = () => runAll(TESTS.filter((t) => $(`pick-${t.id}`).checked));
$('stop').onclick = () => { stopping = true; $('stop').disabled = true; };
$('all').onclick = () => TESTS.forEach((t) => { $(`pick-${t.id}`).checked = true; });
$('none').onclick = () => TESTS.forEach((t) => { $(`pick-${t.id}`).checked = false; });
$('reset').onclick = () => { for (const [id, field] of everyField()) $(id).value = field.value; remember(); };
$('fresh').onclick = async () => {
  note = () => {};
  stopping = false;
  common.timeout = 40;
  setBusy(true);
  try { await openDemo(); } catch (error) { $('sum').textContent = error.message; }
  setBusy(false);
};
$('save').onclick = () => {
  const lines = [`데모B 테스트 결과 (${new Date().toLocaleString('ko-KR')})`, summary(), ''];
  for (const r of results.values()) {
    lines.push(`[${STATES[r.state][1]}] ${r.name} (${r.seconds}초)`, `  계정: ${r.account}`);
    if (r.why) lines.push(`  이유: ${r.why}`);
    lines.push(`  설정: ${JSON.stringify(r.values)}`, ...r.log.map((x) => `  - ${x}`), '');
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }));
  link.download = 'demo-b-test-result.txt';
  document.body.append(link);
  link.click();
  link.remove();
};
