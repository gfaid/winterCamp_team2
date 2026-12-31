// 앱보다 먼저 실행한다.
import { installPractice } from './practice';

const OWN = 'caremate.own-session';
const SESSION = /^sb-.+-auth-token$/;

/** 보호자가 피보호자 프로필로 들어와 있는 로그인 상태인지 */
function isVisiting(saved) {
  try {
    const [, content] = JSON.parse(saved).access_token.split('.');
    return 'act' in JSON.parse(atob(content.replaceAll('-', '+').replaceAll('_', '/')));
  } catch {
    return false;
  }
}

/**
 * 피보호자 프로필을 보다가 새로고침하면 돌아올 길이 없어진다.
 * 넘어가기 전의 로그인 상태를 적어 두었다가, 다시 열 때 보호자 본인으로 시작한다.
 */
function returnToOwnProfile() {
  const { setItem } = Storage.prototype;
  Storage.prototype.setItem = function (key, value) {
    if (this === localStorage && SESSION.test(key) && isVisiting(value)) {
      const before = this.getItem(key);
      if (before && !isVisiting(before)) setItem.call(this, OWN, before);
    }
    setItem.call(this, key, value);
  };
  for (const key of Object.keys(localStorage)) {
    if (!SESSION.test(key) || !isVisiting(localStorage.getItem(key))) continue;
    const own = localStorage.getItem(OWN);
    if (own) setItem.call(localStorage, key, own);
    else localStorage.removeItem(key);
  }
  localStorage.removeItem(OWN);
}

/** 넓은 화면에서도 앱은 휴대폰 틀의 크기를 화면 크기로 알게 한다. */
function fitToPhone() {
  const page = document.documentElement;
  const size = (name) => ({
    get: () => document.getElementById('root')[name],
    configurable: true,
  });
  Object.defineProperty(page, 'clientWidth', size('offsetWidth'));
  Object.defineProperty(page, 'clientHeight', size('offsetHeight'));
  Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
}

/** 한 문장 듣기와 전체 듣기가 겹쳐 들리지 않도록, 새로 재생하면 앞의 것을 멈춘다. */
function playOneAtATime() {
  const Original = globalThis.Audio;
  let playing = null;
  globalThis.Audio = function Audio(source) {
    const audio = new Original(source);
    audio.addEventListener('play', () => {
      if (playing !== audio) playing?.pause();
      playing = audio;
    });
    return audio;
  };
}

returnToOwnProfile();
// 새로고침하면 뒤로 갈 화면이 없으므로 늘 홈에서 시작한다.
history.replaceState(null, '', '/');
fitToPhone();
playOneAtATime();
installPractice();
