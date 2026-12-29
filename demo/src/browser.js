// index.html 하나를 어디서 열어도(파일, 하위 폴더, 미리보기 창) 앱이 맨 위 주소에서 열린 것처럼 만든다.
const START = 'https://caremate.demo/';

/** 앱 코드의 window.location은 빌드할 때 이 값으로 바뀐다. */
export function installLocation() {
  const location = new URL(START);
  location.reload = () => window.location.reload();
  location.assign = (href) => window.open(href, '_blank', 'noopener');
  location.replace = location.assign;
  globalThis.__demoLocation = location;

  for (const name of ['pushState', 'replaceState']) {
    const original = History.prototype[name];
    History.prototype[name] = function (state, title, url) {
      if (url != null) location.href = new URL(url, location.href).href;
      original.call(this, { ...state, demoUrl: location.href }, title);
    };
  }
  window.addEventListener(
    'popstate',
    (event) => {
      if (event.state?.demoUrl) location.href = event.state.demoUrl;
    },
    true,
  );
}

/** 저장 공간을 막아 둔 미리보기 창에서도 돌아가게 한다. 새로고침하면 처음으로 돌아가므로 기억할 필요도 없다. */
export function installStorage() {
  for (const name of ['localStorage', 'sessionStorage']) {
    const items = new Map();
    const storage = {
      getItem: (key) => items.get(String(key)) ?? null,
      setItem: (key, value) => void items.set(String(key), String(value)),
      removeItem: (key) => void items.delete(String(key)),
      clear: () => items.clear(),
      key: (index) => [...items.keys()][index] ?? null,
      get length() {
        return items.size;
      },
    };
    Object.defineProperty(window, name, { value: storage, configurable: true });
  }
}

/** 넓은 화면에서도 앱은 휴대폰 틀의 크기를 화면 크기로 알게 한다. */
export function installPhoneSize(root) {
  const page = document.documentElement;
  Object.defineProperty(page, 'clientWidth', { get: () => root.offsetWidth, configurable: true });
  Object.defineProperty(page, 'clientHeight', { get: () => root.offsetHeight, configurable: true });
  Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
}

/** 나뉜 앱 코드는 이미 모두 들어 있으므로, 불러오기를 바로 끝낸다. */
export function installChunkLoader() {
  const original = Node.prototype.appendChild;
  Node.prototype.appendChild = function (node) {
    if (node instanceof HTMLScriptElement && node.getAttribute('src')?.includes('/_expo/static/')) {
      setTimeout(() => node.onload?.(new Event('load')), 0);
      return node;
    }
    return original.call(this, node);
  };
}
