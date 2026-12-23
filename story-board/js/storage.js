/* storage.js — 데이터를 저장하고 불러옵니다.
 *
 * 저장 장소는 두 가지이고, 열린 환경에 따라 자동으로 고릅니다.
 *  - 클라우드: claude.ai에서 열었을 때. 다른 기기에서도 같은 보드가 보입니다.
 *  - 이 브라우저: 파일을 직접 열었을 때. IndexedDB(브라우저 안 데이터베이스)를 씁니다.
 */
App.storage = (() => {
  const TABLES = ['notes', 'links', 'chapters', 'shapes'];
  const held = new Set();      // 쓰는 중이라 아직 저장을 시작하지 않은 키
  let backend = null;          // { write(table, id, value) } 형태의 저장 장소
  const waiting = new Map();   // 저장을 기다리는 값. 키는 'notes/메모id'
  const busy = new Set();      // 지금 저장하고 있는 키
  let ready = false, failed = false, slow = false;

  /* ── 상태 표시 ── */
  function showStatus() {
    const el = App.$('status');
    el.classList.toggle('error', failed);
    el.disabled = !failed;
    if (failed) el.textContent = '저장하지 못했어요. 눌러서 다시 시도';
    else if (!ready) el.textContent = slow ? '아직 불러오지 못했어요' : '불러오는 중';
    else if (waiting.size || busy.size) el.textContent = '저장 중';
    else el.textContent = backend.place;
  }

  /* ── 저장 ── */
  function save(table, id, value) {
    const key = table + '/' + id;
    held.delete(key);
    waiting.set(key, value); // 같은 메모를 연달아 고치면 마지막 값만 남습니다
    flush(key);
  }

  // 같은 메모는 한 번에 하나씩만 저장합니다(순서가 뒤바뀌지 않도록).
  async function flush(key) {
    if (!backend || busy.has(key)) return showStatus();
    busy.add(key);
    while (waiting.has(key)) {
      const value = waiting.get(key);
      waiting.delete(key);
      showStatus();
      try {
        const [table, id] = key.split('/');
        await backend.write(table, id, value);
        failed = false;
      } catch (error) {
        console.error('저장 실패', error);
        if (!waiting.has(key)) waiting.set(key, value); // 값을 잃지 않게 되돌려 둠
        failed = true;
        break;
      }
    }
    busy.delete(key);
    showStatus();
  }
  function retry() {
    failed = false;
    [...waiting.keys()].forEach(flush);
  }

  /* ── 저장 장소 1: 클라우드 ── */
  function useCloud(db) {
    backend = {
      place: '저장됨',
      write: (table, id, value) => {
        const doc = db.collection(table).doc(id);
        return value ? doc.set(value) : doc.delete();
      },
    };
    const loaded = new Set();
    const timer = setTimeout(() => { slow = true; showStatus(); }, 10000);
    for (const table of TABLES) {
      // onSnapshot: 데이터가 바뀔 때마다(다른 기기 포함) 자동으로 불립니다
      db.collection(table).onSnapshot((snap) => {
        App.state.receive(table, snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        if (snap.metadata.fromCache) return; // 아직 확정된 데이터가 아님
        loaded.add(table);
        if (loaded.size === TABLES.length && !ready) { clearTimeout(timer); finish(); }
      }, (error) => {
        console.error('불러오기 실패', error);
        clearTimeout(timer); slow = true; ready = false; showStatus();
      });
    }
  }

  /* ── 저장 장소 2: 이 브라우저 ── */
  const asPromise = (request) => new Promise((ok, no) => {
    request.onsuccess = () => ok(request.result);
    request.onerror = () => no(request.error);
  });
  async function useBrowser() {
    try {
      const open = indexedDB.open('story-board', 3);
      open.onupgradeneeded = () => { // 처음이거나 새 표가 생겼을 때만 불립니다
        for (const table of TABLES) if (!open.result.objectStoreNames.contains(table)) open.result.createObjectStore(table);
      };
      const idb = await asPromise(open);
      idb.onversionchange = () => idb.close();
      const store = (table, mode) => idb.transaction(table, mode).objectStore(table);
      backend = {
        place: '이 브라우저에만 저장됨',
        write: (table, id, value) => {
          const s = store(table, 'readwrite');
          return asPromise(value ? s.put(value, id) : s.delete(id));
        },
      };
      for (const table of TABLES) {
        App.state.receive(table, await asPromise(store(table, 'readonly').getAll()));
      }
    } catch (error) {
      console.error(error);
      backend = { place: '저장할 수 없는 창이에요. 닫으면 사라져요', write: async () => {} };
    }
    finish();
  }

  let onReady = () => {};
  function finish() {
    ready = true; slow = false;
    [...waiting.keys()].forEach(flush); // 불러오는 동안 쓴 것도 저장
    showStatus();
    onReady();
  }

  async function start(callback) {
    onReady = callback;
    App.$('status').onclick = retry;
    const db = window.claude?.use ? await window.claude.use('db') : null;
    if (db) useCloud(db); else await useBrowser();
  }

  return {
    start, save,
    // 쓰는 도중 저장소의 예전 값이 내 글을 덮어쓰지 않게 붙잡아 둡니다
    hold: (table, id) => held.add(table + '/' + id),
    release: (table, id) => held.delete(table + '/' + id),
    isReady: () => ready,
    isCloud: () => backend?.place === '저장됨',
    isSaving: (table, id) => held.has(table + '/' + id) || waiting.has(table + '/' + id) || busy.has(table + '/' + id),
    hasUnsaved: () => waiting.size + busy.size + held.size > 0,
  };
})();
