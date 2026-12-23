/* notes.js — 메모 종이와 압정을 화면에 그립니다. */
App.notes = (() => {
  const layer = App.$('notes'), pins = App.$('pins');
  const elements = new Map(); // 메모 id → { paper, pin, drawn(마지막으로 그린 데이터) }
  // 왼쪽 위에서 압정까지의 거리. 메모는 위쪽 가운데, 글은 왼쪽 옆
  const pinOffset = (kind) => (kind === 'text' ? { x: -8, y: 22 } : { x: 100, y: 12 });
  let words = ''; // 찾기 글자

  // id로 기울기를 정합니다. 같은 메모는 항상 같은 각도예요 (-1.5° ~ 1.5°)
  function tilt(id) {
    let sum = 0;
    for (const ch of id) sum = (sum * 31 + ch.charCodeAt(0)) % 601;
    return sum / 200 - 1.5;
  }
  const nameOf = (note) => note?.title || note?.body?.slice(0, 20) || (note?.photo ? '사진 메모' : '빈 메모');

  function create(id) {
    const paper = document.createElement('article');
    paper.dataset.note = id;
    paper.tabIndex = 0;
    paper.setAttribute('role', 'button');
    paper.style.transform = `rotate(${tilt(id)}deg)`;
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'pin';
    pin.dataset.pin = id;
    layer.append(paper);
    pins.append(pin);
    return { paper, pin, drawn: null };
  }

  // 위치만 옮기기 (끌고 있는 동안 계속 불리므로 가볍게)
  function place(id, x, y) {
    const el = elements.get(id);
    if (!el) return;
    Object.assign(el, { x, y });
    el.paper.style.left = x + 'px';
    el.paper.style.top = y + 'px';
    const pin = pinOffset(el.kind);
    el.pin.style.left = x + pin.x + 'px';
    el.pin.style.top = y + pin.y + 'px';
  }

  function makeImage(photo) {
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.src = App.photos.urlOf(photo);
    // 비율을 미리 정해 두면 사진이 늦게 떠도 종이 크기가 출렁이지 않아요
    img.style.aspectRatio = Math.max(0.65, photo.width / photo.height || 1);
    return img;
  }

  // 종이 안 내용. 사용자가 쓴 글은 textContent로 넣어야 안전합니다(HTML로 해석되지 않음).
  function fill(el, note) {
    const parts = [];
    const add = (tag, text) => {
      const node = document.createElement(tag);
      node.textContent = text;
      parts.push(node);
    };
    if (note.photo) {
      parts.push(makeImage(note.photo));
    }
    if (note.title) add('h3', note.title);
    if (note.body) add('p', note.body);
    if (!note.title && !note.body && !note.photo) add('p', '새 메모');
    const tags = App.tags.makeRow(note);
    if (tags) parts.push(tags);
    if (note.kind !== 'text') add('small', App.KINDS[note.kind] || App.KINDS.idea);
    el.paper.dataset.shelved = note.shelf ? '담음' : '';
    el.paper.replaceChildren(...parts);
    el.pin.setAttribute('aria-label', `${nameOf(note)}에서 실 잇기`);
    el.pin.title = '다른 메모로 끌면 실이 이어져요';
  }

  const matches = (note) => `${note.title} ${note.body} ${App.tags.of(note).join(' ')}`.toLowerCase().includes(words);

  function draw() {
    const { notes } = App.state;
    for (const [id, el] of elements) {
      if (!notes.has(id)) { elements.delete(id); el.paper.remove(); el.pin.remove(); }
    }
    for (const note of notes.values()) {
      if (!elements.has(note.id)) elements.set(note.id, create(note.id));
      const el = elements.get(note.id);
      if (el.drawn !== note) { // 바뀐 메모만 다시 그립니다
        if (!App.inline.isEditing(note.id)) fill(el, note); // 쓰는 중인 입력칸은 건드리지 않기
        el.kind = note.kind;
        place(note.id, note.x, note.y);
        el.paper.style.zIndex = note.z || 0;
        el.drawn = note;
      }
      el.paper.className = `note ${App.KINDS[note.kind] ? note.kind : 'idea'}`;
      el.paper.classList.toggle('editing', App.inline.isEditing(note.id));
      el.paper.classList.toggle('found', Boolean(words) && matches(note));
      el.paper.classList.toggle('picked', App.select.has(note.id)); // 여러 개 고르기
    }
  }

  const boxOf = (id) => { const el = elements.get(id); return el ? { x: el.x, y: el.y, w: widthOf(id), h: heightOf(id) } : null; };
  const paperOf = (id) => elements.get(id)?.paper;
  function refresh(id) { // 내용을 강제로 다시 그리기
    const el = elements.get(id);
    if (el) { el.drawn = null; draw(); App.shapes.follow([id]); App.links.draw(); }
  }
  const widthOf = (id) => elements.get(id)?.paper.offsetWidth || 200;
  const heightOf = (id) => elements.get(id)?.paper.offsetHeight || 170;
  function pinOf(id) {
    const el = elements.get(id);
    if (!el) return null;
    const pin = pinOffset(el.kind);
    return { x: el.x + pin.x, y: el.y + pin.y };
  }

  // 화면 가운데에서 바깥으로 돌며 겹치지 않는 빈자리를 찾습니다
  function freeSpot(near) {
    const all = [...App.state.notes.values()].map((n) => ({ x: n.x, y: n.y, w: widthOf(n.id), h: heightOf(n.id) }))
      .concat([...App.state.shapes.keys()].map(App.shapes.boxOf)); // 묶음 도형 안에 멋대로 들어가지 않게
    const isFree = (x, y) => all.every((n) => x > n.x + n.w + 25 || x + 225 < n.x || y > n.y + n.h + 25 || y + 195 < n.y);
    for (let i = 0; i < 1500; i++) {
      const angle = i * 0.7, distance = 14 * Math.sqrt(i) * 2;
      const x = Math.round(near.x - 100 + Math.cos(angle) * distance);
      const y = Math.round(near.y - 80 + Math.sin(angle) * distance);
      if (isFree(x, y)) return { x, y };
    }
    return { x: near.x, y: near.y };
  }

  function make(fields) {
    return { id: App.state.newId(), kind: 'idea', title: '', body: '', photo: null, x: 0, y: 0, z: App.state.topZ(), ...fields };
  }

  // 메모를 삭제하면 달려 있던 실도 함께 사라집니다 (되돌리기로 함께 살아남)
  function remove(id) {
    const { change, linksOf, commit } = App.state;
    commit([...linksOf(id).map((l) => change('links', l.id, null)), ...App.shapes.leaving([id]), change('notes', id, null)]);
    App.toast('메모를 삭제했어요', true);
  }

  return {
    draw, refresh, paperOf, makeImage, place, boxOf, widthOf, heightOf, pinOf, freeSpot, make, remove, nameOf,
    findAll: () => [...App.state.notes.values()].filter(matches),
    setWords: (text) => { words = text.trim().toLowerCase(); App.state.emit(); },
  };
})();
