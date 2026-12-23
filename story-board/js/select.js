/* select.js — 메모를 여러 개 골라서 그룹으로 묶습니다.
 *
 * 고르는 방법: 왼쪽 도구의 [여러 개]를 켜고 메모를 누르거나 빈 곳에서 끌어 네모로 감싸기.
 *             키보드가 있으면 Shift를 누른 채로도 똑같이 할 수 있습니다.
 * 고른 것은 잠깐 쓰는 표시라서 저장하지 않습니다. 묶은 그룹은 shapes.js가 저장하고 그립니다.
 */
App.select = (() => {
  const { $, state, shapes } = App;
  const picked = new Set(); // 고른 메모 id들
  let frame = null;         // 끌어서 고를 때 보이는 네모

  const has = (id) => picked.has(id);
  const all = () => [...picked].filter((id) => state.notes.has(id));

  function change(run) { run(); state.emit(); }
  const toggle = (id) => change(() => { if (!picked.delete(id)) picked.add(id); });
  const clear = () => { if (picked.size) change(() => picked.clear()); };
  // 고르기를 마치고 평소 상태로
  function finish() { clear(); if (App.tools.current() === 'pick') App.tools.use('select'); }

  /* ── 네모로 감싸 고르기 (a, b는 화면 좌표) ── */
  function showFrame(a, b) {
    if (!frame) { frame = document.createElement('div'); frame.className = 'pick-frame'; document.body.append(frame); }
    Object.assign(frame.style, {
      left: Math.min(a.x, b.x) + 'px', top: Math.min(a.y, b.y) + 'px',
      width: Math.abs(a.x - b.x) + 'px', height: Math.abs(a.y - b.y) + 'px',
    });
  }
  function hideFrame() { frame?.remove(); frame = null; }
  function pickInside(a, b) {
    hideFrame();
    const p = App.view.toWorld(Math.min(a.x, b.x), Math.min(a.y, b.y)), q = App.view.toWorld(Math.max(a.x, b.x), Math.max(a.y, b.y));
    change(() => {
      for (const id of state.notes.keys()) { // 조금이라도 걸치면 고릅니다
        const box = App.notes.boxOf(id);
        if (box.x < q.x && box.x + box.w > p.x && box.y < q.y && box.y + box.h > p.y) picked.add(id);
      }
    });
  }

  /* ── 고른 메모로 할 수 있는 일 ── */
  const groupsOf = (ids) => [...new Set(ids.map(shapes.groupOf).filter(Boolean))];
  $('pick-group').onclick = () => { const ids = all(); finish(); shapes.group(ids); };
  $('pick-join').onclick = () => { const ids = all(), [group] = groupsOf(ids); finish(); shapes.join(group, ids); };
  $('pick-leave').onclick = () => { const ids = all(); finish(); shapes.leave(ids); };
  $('pick-cancel').onclick = finish;

  function draw() {
    for (const id of picked) if (!state.notes.has(id)) picked.delete(id);
    const ids = all(), groups = groupsOf(ids);
    $('pick-bar').hidden = !ids.length;
    if (!ids.length) return;
    $('toast').hidden = true; // 같은 자리에 뜨므로 안내는 치웁니다
    $('pick-count').textContent = `메모 ${ids.length}개`;
    $('pick-group').disabled = ids.length < 2;
    // 이미 있는 그룹 하나와 그룹 밖의 메모를 함께 골랐으면, 그 그룹에 넣을 수 있습니다
    $('pick-join').hidden = groups.length !== 1 || ids.every(shapes.groupOf);
    if (groups.length === 1) $('pick-join').textContent = `'${shapes.nameOf(groups[0]).slice(0, 10)}'에 넣기`;
    $('pick-leave').hidden = !groups.length;
  }
  state.onChange(draw);

  return { has, all, toggle, clear, finish, showFrame, hideFrame, pickInside };
})();
