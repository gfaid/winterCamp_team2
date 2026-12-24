// 분석이 끝난 자료(data.json)를 데이터베이스처럼 읽고 쓴다.
// 바꾼 내용은 이 화면의 메모리에만 남아서 다른 방문자에게 영향을 주지 않는다
const KEY = 'scenefinder-me', store = {}, watchers = [];
const fileData = fetch('data.json').then(r => r.json()).then(d => { for (const c in d) store[c] = new Map(d[c].map(x => [x.id, x])); return store });
const one = (id, d) => ({ id, exists: d != null, data: () => d });
const send = w => w.ok({ docs: [...(store[w.c]?.values() || [])].map(x => one(x.id, x)) });
const changed = c => watchers.filter(w => w.c === c).forEach(send);
const fileDb = { collection: c => ({ onSnapshot: (ok, no) => { const w = { c, ok }; fileData.then(() => { watchers.push(w); send(w) }, no) } }),
  doc: path => { if (path.startsWith('data/')) return { get: async () => { try { return one('me', JSON.parse(localStorage.getItem(KEY))) } catch { return one('me', null) } }, set: async d => { try { localStorage.setItem(KEY, JSON.stringify(d)) } catch {} } };
    const [c, id] = path.split('/'); return { set: async d => { await fileData; (store[c] ??= new Map).set(id, { ...d, id }); changed(c) }, update: async d => { await fileData; if (!store[c]?.has(id)) throw Error('없는 기록이에요.'); store[c].set(id, { ...store[c].get(id), ...d }); changed(c) }, delete: async () => { store[c]?.delete(id); changed(c) } } } };
