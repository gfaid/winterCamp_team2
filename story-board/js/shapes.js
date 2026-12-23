/* shapes.js — 사건들을 묶는 도형입니다. 메모보다 아래층에 그려집니다.
 *
 * 도형 하나: { id, shape, x, y, w, h, label, color, members }
 * members(메모 id 목록)가 있으면 "그룹"입니다. 그룹은 위치가 아니라 이 목록으로 묶고,
 * 테두리도 메모들을 따라 저절로 맞춰집니다. members가 없으면 아래처럼 동작하는 보통 도형입니다.
 * "도형 안에 있다"는 따로 저장하지 않고 위치로 판단합니다.
 * 그래서 메모를 끌어 넣으면 묶이고, 끌어내면 풀립니다.
 */
App.shapes = (() => {
  const { $, state } = App;
  const layer = $('shapes');
  const NS = 'http://www.w3.org/2000/svg';
  const elements = new Map(); // 도형 id → 화면 요소와 현재 위치
  let ghost = null;           // 새로 그리는 중에 보이는 임시 도형

  // 도형 모양을 SVG 선으로 표현
  function outline(shape, w, h) {
    if (shape === 'oval') return `M0 ${h / 2} A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2} A${w / 2} ${h / 2} 0 1 1 0 ${h / 2} Z`;
    if (shape === 'diamond') return `M${w / 2} 0 L${w} ${h / 2} L${w / 2} ${h} L0 ${h / 2} Z`;
    const r = Math.min(26, w / 2, h / 2); // 모서리 둥글기
    return `M${r} 0 H${w - r} Q${w} 0 ${w} ${r} V${h - r} Q${w} ${h} ${w - r} ${h} H${r} Q0 ${h} 0 ${h - r} V${r} Q0 0 ${r} 0 Z`;
  }

  function create(id) {
    const box = document.createElement('div');
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.append(path);
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'shape-label';
    label.dataset.label = id;
    const corner = document.createElement('span'); // 크기 조절 손잡이
    corner.className = 'shape-corner';
    corner.dataset.resize = id;
    box.dataset.shape = id;
    box.append(svg, label, corner);
    layer.append(box);
    return { box, path, label };
  }

  function put(el, { shape, x, y, w, h }) {
    Object.assign(el, { shape, x, y, w, h });
    Object.assign(el.box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    el.path.setAttribute('d', outline(shape, w, h));
  }
  // 끄는 동안 임시로 위치나 크기를 바꿉니다
  const place = (id, change) => { const el = elements.get(id); if (el) put(el, { ...el, ...change }); };

  function draw() {
    for (const [id, el] of elements) if (!state.shapes.has(id)) { elements.delete(id); el.box.remove(); }
    for (const item of state.shapes.values()) {
      if (!elements.has(item.id)) elements.set(item.id, create(item.id));
      const el = elements.get(item.id);
      if (el.drawn === item && !item.members) continue; // 그룹은 메모가 움직였을 수 있어 늘 다시 맞춥니다
      el.drawn = item;
      put(el, { ...item, ...hug(item) });
      el.box.className = `shape ${item.members ? 'group ' : ''}${App.FILLS[item.color] ? item.color : 'sun'}`;
      el.label.textContent = item.label || '이름 붙이기';
      el.label.classList.toggle('unnamed', !item.label);
      // 작은 도형이 큰 도형 위에 오도록 (안쪽 도형도 누를 수 있게)
      el.box.style.zIndex = Math.max(1, 100000 - Math.round((el.w * el.h) / 100));
    }
  }

  /* ── 그룹 ── */
  const living = (item) => (item.members || []).filter((id) => state.notes.has(id));
  // 그룹의 메모들을 모두 감싸는 네모
  function hug(item) {
    const boxes = living(item).map(App.notes.boxOf).filter(Boolean);
    if (!boxes.length) return {};
    const SIDE = 26, TOP = 40; // 위쪽은 이름표 자리라 조금 넓게
    const x = Math.min(...boxes.map((b) => b.x)) - SIDE, y = Math.min(...boxes.map((b) => b.y)) - TOP;
    return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) + SIDE - x, h: Math.max(...boxes.map((b) => b.y + b.h)) + SIDE - y };
  }
  // 이 메모가 든 그룹의 id. 메모 하나는 한 그룹에만 들어갑니다
  const groupOf = (noteId) => [...state.shapes.values()].find((item) => item.members?.includes(noteId))?.id || null;
  // 메모를 끄는 동안 그룹 테두리와 거기 달린 화살표가 따라오게 합니다
  function follow(noteIds) {
    for (const id of new Set(noteIds.map(groupOf).filter(Boolean))) { place(id, hug(state.shapes.get(id))); App.links.follow(id); }
  }
  // 메모들을 지금 그룹에서 빼는 변경 목록. 비게 되는 그룹은 달린 선과 함께 지웁니다
  function leaving(noteIds, except) {
    return [...state.shapes.values()].flatMap((item) => {
      if (item.id === except || !item.members?.some((id) => noteIds.includes(id))) return [];
      const members = living(item).filter((id) => !noteIds.includes(id));
      if (members.length) return [state.change('shapes', item.id, { ...item, members })];
      return [...state.linksOf(item.id).map((l) => state.change('links', l.id, null)), state.change('shapes', item.id, null)];
    });
  }
  function group(noteIds) {
    if (noteIds.length < 2) return;
    const item = { id: state.newId(), shape: 'box', x: 0, y: 0, w: 200, h: 200, label: '', color: 'sun', members: noteIds };
    Object.assign(item, hug(item));
    state.commit([...leaving(noteIds), state.change('shapes', item.id, item)]);
    open(item.id); // 바로 이름을 붙일 수 있게
  }
  function join(id, noteIds, moved = []) { // moved: 끌어다 놓은 메모의 새 위치 (되돌리기 한 칸으로 묶으려고)
    const item = state.shapes.get(id);
    state.commit([...moved, ...leaving(noteIds, id), state.change('shapes', id, { ...item, members: [...new Set([...living(item), ...noteIds])] })]);
    App.toast(`'${nameOf(id)}'에 넣었어요`, true);
  }
  function leave(noteIds) {
    state.commit(leaving(noteIds));
    App.toast('그룹에서 뺐어요', true);
  }
  // 보드의 한 점을 품고 있는 그룹
  function groupAt(x, y) {
    return [...state.shapes.values()].filter((item) => item.members).map((item) => item.id)
      .find((id) => { const b = boxOf(id); return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; }) || null;
  }

  function boxOf(id) {
    const el = elements.get(id);
    return el ? { x: el.x, y: el.y, w: el.w, h: el.h, shape: el.shape } : null;
  }
  const nameOf = (id) => (state.shapes.has(id) ? state.shapes.get(id).label || (state.shapes.get(id).members ? '이름 없는 그룹' : '이름 없는 묶음') : App.notes.nameOf(state.notes.get(id)));

  // 그룹이면 목록에 있는 메모들, 보통 도형이면 안에 가운데가 들어온 메모와 작은 도형들
  function membersOf(id) {
    if (state.shapes.get(id).members) return { notes: living(state.shapes.get(id)), shapes: [] };
    const outer = boxOf(id);
    const isInside = (b) => {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      return cx > outer.x && cx < outer.x + outer.w && cy > outer.y && cy < outer.y + outer.h;
    };
    const inner = [...state.shapes.keys()].filter((s) => s !== id && isInside(boxOf(s)) && boxOf(s).w * boxOf(s).h < outer.w * outer.h);
    const notes = [...state.notes.keys()].filter((n) => isInside(App.notes.boxOf(n)));
    // 도형 안에 그룹이 있으면 그 그룹의 메모도 함께
    return { notes: [...new Set([...notes, ...inner.flatMap((s) => living(state.shapes.get(s)))])], shapes: inner };
  }
  const contains = (id, other) => { const m = membersOf(id); return m.notes.includes(other) || m.shapes.includes(other); };

  /* ── 새로 그리기 ── */
  function rectFrom(a, b) {
    return { x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)), w: Math.round(Math.abs(a.x - b.x)), h: Math.round(Math.abs(a.y - b.y)) };
  }
  function showGhost(shape, a, b) {
    if (!ghost) { ghost = create('new'); ghost.box.className = 'shape sun ghost'; ghost.label.hidden = true; }
    put(ghost, { shape, ...rectFrom(a, b) });
  }
  function hideGhost() { ghost?.box.remove(); ghost = null; }

  function add(shape, a, b) {
    let rect = rectFrom(a, b);
    if (rect.w < 60 || rect.h < 60) rect = { x: Math.round(a.x - 180), y: Math.round(a.y - 130), w: 360, h: 260 }; // 콕 누르면 기본 크기
    const item = { id: state.newId(), shape, ...rect, label: '', color: 'sun' };
    state.commit([state.change('shapes', item.id, item)]);
    open(item.id);
  }

  /* ── 편집 창 ── */
  const dialog = $('shape-dialog'), session = App.editor.makeSession('shapes');
  App.editor.makeChoices($('shape-kinds'), 'shape-kind', App.SHAPES);
  App.editor.makeChoices($('shape-colors'), 'shape-color', App.FILLS);
  App.editor.closeOnOutside(dialog);

  // 그룹에 든 메모 이름들. 누르면 그룹에서 빠집니다 (마지막 하나는 남깁니다)
  function drawMembers() {
    const item = state.shapes.get(session.id), ids = item.members ? living(item) : [];
    $('shape-members').hidden = !item.members;
    $('shape-members').replaceChildren(...ids.map((id) => {
      const button = document.createElement('button'), name = App.notes.nameOf(state.notes.get(id));
      button.type = 'button';
      button.textContent = ids.length > 1 ? `${name} ×` : name;
      button.disabled = ids.length < 2;
      button.setAttribute('aria-label', `${name} 그룹에서 빼기`);
      button.onclick = () => { session.update({ members: ids.filter((other) => other !== id) }); drawMembers(); };
      return button;
    }));
    $('shape-kinds').hidden = Boolean(item.members); // 그룹 테두리는 늘 네모입니다
    $('shape-delete').textContent = item.members ? '그룹 풀기' : '도형만 삭제';
    $('shape-ask').textContent = item.members ? '이 그룹으로 질문 받기' : '이 묶음으로 질문 받기';
  }

  function open(id) {
    const item = state.shapes.get(id);
    if (!item) return;
    session.begin(id);
    $('shape-name').value = item.label;
    $('shape-kind-' + (App.SHAPES[item.shape] ? item.shape : 'box')).checked = true;
    $('shape-color-' + (App.FILLS[item.color] ? item.color : 'sun')).checked = true;
    drawMembers();
    dialog.showModal();
    $('shape-name').focus();
  }
  dialog.addEventListener('input', () => session.update({
    label: $('shape-name').value.trim(),
    shape: App.editor.picked('shape-kind'),
    color: App.editor.picked('shape-color'),
  }));
  dialog.addEventListener('close', () => { if (session.id) session.end(); });
  $('shape-ask').onclick = () => { const { id } = session; dialog.close(); App.ask.openFor(id); };
  $('shape-delete').onclick = () => {
    const { id } = session, isGroup = Boolean(state.shapes.get(id).members);
    session.end();
    // 도형과 도형에 달린 선만 지웁니다. 안에 있던 메모는 남습니다.
    state.commit([...state.linksOf(id).map((l) => state.change('links', l.id, null)), state.change('shapes', id, null)]);
    App.toast(isGroup ? '그룹을 풀었어요. 메모는 그대로예요' : '도형을 지웠어요. 메모는 그대로예요', true);
    dialog.close();
  };

  return { draw, place, boxOf, nameOf, membersOf, contains, showGhost, hideGhost, add, open, follow, leaving, group, join, leave, groupOf, groupAt };
})();
