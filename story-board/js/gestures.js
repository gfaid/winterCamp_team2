/* gestures.js — 마우스와 손가락의 움직임을 해석합니다.
 *
 * 누른 곳에 따라 하는 일이 달라집니다.
 *   빈 보드 → 화면 이동(pan) / 메모 → 메모 옮기기(note)
 *   도형 → 안의 메모와 함께 옮기기(shape) / 도형 모서리 → 크기 바꾸기(resize)
 *   도형 도구 → 새 도형 그리기(draw) / 화살표 도구 → 화살표 잇기(pin과 같은 방식)
 *   여러 개 도구 또는 Shift → 네모로 감싸 고르기(pick) / 고른 메모 → 고른 것 모두 옮기기(shape와 같은 방식)
 *   쓰는 중인 입력칸 → 아무것도 안 함(글 고르기에 양보)
 *   압정 → 실 잇기(pin)      / 손가락 두 개 → 확대·축소(pinch)
 * 움직이지 않고 뗐다면 "누르기"이므로 맨 아래 click에서 처리합니다.
 */
App.gestures = (() => {
  const board = App.$('board');
  const pointers = new Map(); // 지금 눌려 있는 손가락(또는 마우스)들
  let action = null;          // 진행 중인 동작
  let opened = null;          // 방금 글 칸을 연 위치와 시각
  let closedAt = -1000;       // 메모나 편집 창을 마지막으로 닫은 시각
  let wasWriting = false;     // 누르기 직전에 글을 쓰고 있었는지
  let hadButtons = false;     // 누르기 직전에 메모의 버튼들이 떠 있었는지 (손가락일 때만)
  let moved = false;          // 5픽셀 넘게 움직였는지

  board.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || e.target.closest('.write')) return;
    wasWriting = Boolean(App.inline.current());
    hadButtons = e.pointerType === 'touch' && Boolean(document.activeElement.closest('[data-note]'));
    if (e.isPrimary) pointers.clear(); // 놓친 손가락 기록 청소
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2) { cancel(); action = { type: 'pinch' }; moved = true; return; }
    if (pointers.size > 2) return;

    moved = false;
    const pin = e.target.closest('[data-pin]'), paper = e.target.closest('[data-note]') || App.actions.paperUnder(e.target); // 버튼 위에서 끌어도 메모가 옮겨집니다
    const start = { x: e.clientX, y: e.clientY };
    const shape = e.target.closest('[data-shape]')?.dataset.shape, tool = App.tools.current();
    const isPicked = paper && App.select.has(paper.dataset.note);
    if (isPicked && (tool === 'pick' || tool === 'select')) {
      action = { type: 'shape', start, group: App.select.all().map((n) => ({ table: 'notes', id: n, ...App.notes.boxOf(n) })) };
    } else if (isPicking(e)) { App.inline.end(); action = { type: 'pick', start }; }
    else if (tool === 'arrow') {
      const id = itemAt(e.clientX, e.clientY);
      action = id ? { type: 'pin', id, start, arrow: 'to' } : { type: 'pan', start };
    } else if (tool !== 'select') action = { type: 'draw', shape: tool, start };
    else if (pin) action = { type: 'pin', id: pin.dataset.pin, start, arrow: 'none' };
    else if (paper) action = { type: 'note', id: paper.dataset.note, note: App.state.notes.get(paper.dataset.note), start };
    else if (e.target.closest('[data-resize]')) action = { type: 'resize', id: shape, box: App.shapes.boxOf(shape), start };
    else if (shape) action = { type: 'shape', id: shape, start, group: null };
    else action = { type: 'pan', start };
  });

  const isPicking = (e) => App.tools.current() === 'pick' || (e.shiftKey && App.tools.current() === 'select');

  // 도형과 그 안의 것들이 처음에 있던 자리를 적어 둡니다
  function collect(id) {
    const { notes, shapes } = App.shapes.membersOf(id);
    return [...[id, ...shapes].map((s) => ({ table: 'shapes', id: s, ...App.shapes.boxOf(s) })),
      ...notes.map((n) => ({ table: 'notes', id: n, ...App.notes.boxOf(n) }))];
  }
  function moveGroup(group, dx, dy) {
    for (const item of group) {
      if (item.table === 'notes') App.notes.place(item.id, item.x + dx, item.y + dy);
      else App.shapes.place(item.id, { x: item.x + dx, y: item.y + dy });
    }
    group.forEach((item) => App.links.follow(item.id));
    App.shapes.follow(group.filter((item) => item.table === 'notes').map((item) => item.id));
  }

  board.addEventListener('pointermove', (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) { // 누르지 않고 움직이는 중: 잇기 상태면 실이 마우스를 따라옴
      if (App.links.getFrom()) App.links.showPreview(App.links.getFrom(), App.view.toWorld(e.clientX, e.clientY));
      return;
    }
    const now = { x: e.clientX, y: e.clientY };
    if (action?.type === 'pinch') pinch(e.pointerId, now);
    pointers.set(e.pointerId, now);
    if (!action || action.type === 'pinch') return;

    if (!moved) {
      if (Math.hypot(now.x - action.start.x, now.y - action.start.y) < 5) return;
      moved = true;
      board.setPointerCapture(e.pointerId); // 보드 밖으로 나가도 계속 추적
      board.classList.add('dragging');
    }
    if (action.type === 'pick') App.select.showFrame(action.start, now);
    if (action.type === 'pan') App.view.pan(now.x - last.x, now.y - last.y);
    if (action.type === 'pin') App.links.showPreview(action.id, App.view.toWorld(now.x, now.y), action.arrow);
    if (action.type === 'draw') App.shapes.showGhost(action.shape, App.view.toWorld(action.start.x, action.start.y), App.view.toWorld(now.x, now.y));
    if (action.type === 'shape' || action.type === 'resize') {
      const a = App.view.toWorld(action.start.x, action.start.y), b = App.view.toWorld(now.x, now.y);
      const dx = Math.round(b.x - a.x), dy = Math.round(b.y - a.y);
      if (action.type === 'shape') {
        action.group ||= collect(action.id);
        Object.assign(action, { dx, dy });
        moveGroup(action.group, dx, dy);
      } else {
        action.size = { w: Math.max(80, action.box.w + dx), h: Math.max(80, action.box.h + dy) };
        App.shapes.place(action.id, action.size);
        App.links.follow(action.id);
      }
    }
    if (action.type === 'note') {
      const a = App.view.toWorld(action.start.x, action.start.y), b = App.view.toWorld(now.x, now.y);
      action.x = Math.round(action.note.x + b.x - a.x);
      action.y = Math.round(action.note.y + b.y - a.y);
      App.notes.place(action.id, action.x, action.y);
      App.links.follow(action.id);
      App.shapes.follow([action.id]);
    }
  });

  function pinch(id, now) {
    const old = [...pointers.values()];
    const next = [...pointers].map(([key, p]) => (key === id ? now : p));
    const distance = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const middle = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    if (next.length < 2) return;
    const m0 = middle(old), m1 = middle(next);
    App.view.pan(m1.x - m0.x, m1.y - m0.y);
    App.view.zoomAt(m1.x, m1.y, distance(next) / distance(old));
  }

  board.addEventListener('pointerup', (e) => {
    if (!pointers.delete(e.pointerId)) return;
    const done = action;
    action = null;
    board.classList.remove('dragging');
    if (!done || !moved) return;

    if (done.type === 'note' && App.state.notes.has(done.id)) {
      if (App.shelf.contains(e.clientX, e.clientY)) { // 사이드바 위에 놓으면 담고 제자리로
        const { x, y } = App.state.notes.get(done.id);
        App.notes.place(done.id, x, y);
        App.links.follow(done.id);
        App.shapes.follow([done.id]);
        return App.shelf.add(done.id);
      }
      const note = { ...App.state.notes.get(done.id), x: done.x, y: done.y, z: App.state.topZ() };
      const change = App.state.change('notes', done.id, note), box = App.notes.boxOf(done.id);
      // 그룹에 없는 메모를 그룹 안에 놓으면 그 그룹에 들어갑니다
      const group = !App.shapes.groupOf(done.id) && App.shapes.groupAt(box.x + box.w / 2, box.y + box.h / 2);
      if (group) App.shapes.join(group, [done.id], [change]);
      else App.state.commit([change]);
    }
    if (done.type === 'pick') App.select.pickInside(done.start, { x: e.clientX, y: e.clientY });
    if (done.type === 'draw') {
      App.shapes.hideGhost();
      App.tools.use('select');
      App.shapes.add(done.shape, App.view.toWorld(done.start.x, done.start.y), App.view.toWorld(e.clientX, e.clientY));
    }
    if (done.type === 'shape') { // 묶음 전체를 되돌리기 한 칸으로 기록
      const items = done.group.filter((item) => App.state[item.table].has(item.id));
      App.state.commit(items.map((item) => App.state.change(item.table, item.id,
        { ...App.state[item.table].get(item.id), x: item.x + done.dx, y: item.y + done.dy })));
    }
    if (done.type === 'resize' && App.state.shapes.has(done.id)) {
      App.state.commit([App.state.change('shapes', done.id, { ...App.state.shapes.get(done.id), ...done.size })]);
    }
    if (done.type === 'pin') {
      if (done.arrow !== 'none') App.tools.use('select');
      App.links.setFrom(null);
      App.links.hidePreview();
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const target = under?.closest('#board') && itemAt(e.clientX, e.clientY, done.id);
      if (target) App.links.connect(done.id, target, done.arrow);
      else if (under?.closest('#board')) { // 빈 곳에 놓으면 이어진 새 메모
        const spot = App.view.toWorld(e.clientX, e.clientY);
        App.inline.newNote({ x: Math.round(spot.x - 100), y: Math.round(spot.y - 12) }, done.id, done.arrow);
      }
    }
  });

  // 화면의 한 점에 있는 메모나 도형의 id. 위에 선이나 이름표가 겹쳐 있어도 그 아래까지 찾습니다.
  // fromId를 주면 자기 자신과, 자기를 감싼 도형은 건너뜁니다.
  function itemAt(x, y, fromId) {
    const stack = document.elementsFromPoint(x, y); // 맨 위부터 아래 순서
    for (const el of stack) {
      const found = el.closest('[data-pin], [data-note]');
      if (found) return found.dataset.pin || found.dataset.note;
    }
    for (const el of stack) {
      const id = el.closest('[data-shape]')?.dataset.shape;
      if (id && id !== fromId && !(fromId && App.shapes.contains(id, fromId))) return id;
    }
    return null;
  }

  // 하던 동작을 없던 일로
  function cancel() {
    if (action?.type === 'note' && moved && App.state.notes.has(action.id)) {
      const { x, y } = App.state.notes.get(action.id);
      App.notes.place(action.id, x, y);
      App.links.follow(action.id);
      App.shapes.follow([action.id]);
    }
    App.select.hideFrame();
    if (action?.type === 'shape' && action.group) moveGroup(action.group, 0, 0);
    if (action?.type === 'resize' && moved) { App.shapes.place(action.id, action.box); App.links.follow(action.id); }
    App.shapes.hideGhost();
    App.links.hidePreview();
    board.classList.remove('dragging');
    action = null;
  }
  board.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); cancel(); });

  /* ── 누르기 (키보드 Enter로 압정을 눌러도 여기로 옵니다) ── */
  board.addEventListener('click', (e) => {
    if (isPicking(e)) { // 여러 개 고르는 중: 메모를 누르면 고르거나 풀기
      if (moved && e.detail > 0) return;
      const id = itemAt(e.clientX, e.clientY);
      if (App.state.notes.has(id)) App.select.toggle(id);
      return;
    }
    if (App.tools.current() !== 'select') return useTool(e);
    if (App.select.all().length && !(moved && e.detail > 0)) { // 고른 채로 그냥 누르면 풀기
      App.select.clear();
      if (!e.target.closest('[data-note]')) return;
    }
    if (isRepeat(e)) return;
    const justClosed = e.timeStamp - closedAt < 500; // 닫으려고 누른 클릭이 이어지는 중
    if (e.target.closest('.write') || (moved && e.detail > 0)) return; // 끌기가 끝난 뒤의 click은 무시
    const from = App.links.getFrom();
    const pin = e.target.closest('[data-pin]')?.dataset.pin;
    const note = e.target.closest('[data-note]')?.dataset.note;
    const link = e.target.closest('[data-link]')?.dataset.link;
    if (from) {
      const arrow = App.links.getArrow(), target = pin || note || itemAt(e.clientX, e.clientY, from);
      App.links.setFrom(null);
      if (target) App.links.connect(from, target, arrow);
    } else if (pin) App.links.setFrom(pin);
    else if (note && note === App.inline.current()) App.inline.resume(); // 쓰는 중인 종이의 여백: 계속 쓰기
    else if (note) { // 메모를 누르면 고르기만 합니다. 글은 [수정] 버튼으로 고칩니다 (actions.js)
      App.inline.end();
      App.notes.paperOf(note).focus({ preventScroll: true });
      App.view.reveal(App.actions.bar); // 버튼이 화면 밖이면 보드를 조금 옮겨서 보여 줍니다
    }
    else if (link) App.editor.openLink(link);
    else if (e.target.closest('[data-label]')) App.shapes.open(e.target.closest('[data-label]').dataset.label);
    else if (e.target.closest('[data-resize]')) return;
    else if (wasWriting) { App.inline.end(); markClosed(); } // 쓰던 중 바깥을 누르면 닫기만
    else if (hadButtons) document.activeElement.blur(); // 휴대폰: 메모의 버튼들을 치우기만
    else if (justClosed) return; // 닫은 직후의 클릭으로는 새로 만들지 않습니다
    else { // 빈 보드를 누르면 그 자리에 바로 글쓰기
      opened = { x: e.clientX, y: e.clientY, time: e.timeStamp };
      const spot = App.view.toWorld(e.clientX, e.clientY);
      App.inline.newNote({ kind: 'text', x: Math.round(spot.x - 12), y: Math.round(spot.y - 22) });
    }
  });

  // 도구를 고른 채 끌지 않고 콕 눌렀을 때
  function useTool(e) {
    if (moved && e.detail > 0) return;
    const tool = App.tools.current();
    const id = itemAt(e.clientX, e.clientY);
    App.tools.use('select');
    if (tool === 'arrow') { if (id) App.links.setFrom(id, 'to'); return; }
    const spot = App.view.toWorld(e.clientX, e.clientY);
    App.shapes.add(tool, spot, spot);
  }

  /* 버릇처럼 빠르게 두 번 눌렀을 때: 두 번째는 무시합니다.
     첫 번째에 열린 글 칸이 화면 안쪽으로 옮겨지면, 두 번째가 '바깥 누르기'가 되어 닫혀 버리기 때문입니다. */
  function isRepeat(e) {
    return Boolean(opened) && App.inline.current() && e.timeStamp - opened.time < 400 && Math.hypot(e.clientX - opened.x, e.clientY - opened.y) < 25;
  }
  board.addEventListener('mousedown', (e) => { if (isRepeat(e)) e.preventDefault(); }); // 쓰는 칸의 초점을 지킴

  function markClosed() { closedAt = performance.now(); }

  // 휠은 이동, Ctrl(또는 ⌘)+휠과 터치패드 두 손가락 벌리기는 확대
  board.addEventListener('wheel', (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 20 : 1;
    if (e.ctrlKey || e.metaKey) App.view.zoomAt(e.clientX, e.clientY, Math.exp(-Math.max(-60, Math.min(60, e.deltaY * unit)) * 0.006));
    else if (e.shiftKey && !e.deltaX) App.view.pan(-e.deltaY * unit, 0);
    else App.view.pan(-e.deltaX * unit, -e.deltaY * unit);
  }, { passive: false });

  // 키보드: 메모에 초점이 있을 때 Enter로 열기, 화살표로 옮기기, Delete로 삭제
  board.addEventListener('keydown', (e) => {
    const id = e.target.dataset?.note;
    if (!id) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { // 맥의 delete 키는 Backspace로 들어옵니다
      e.preventDefault();
      App.notes.remove(id);
      return;
    }
    const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (step) {
      e.preventDefault();
      const note = App.state.notes.get(id);
      App.state.commit([App.state.change('notes', id, { ...note, x: note.x + step[0], y: note.y + step[1] })]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (App.links.getFrom()) e.target.click(); // 실을 잇는 중이면 이 메모에 잇기
      else App.inline.start(id);
    }
  });

  return { markClosed };
})();
