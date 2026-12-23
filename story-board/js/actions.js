/* actions.js — 메모에 뜨는 [수정] [담기] [질문] [삭제] 버튼입니다.
 *
 * 버튼 묶음은 하나만 만들어 두고, 지금 가리키는 메모 위로 옮겨 다닙니다.
 *   마우스: 메모에 올리면 나타남 / 손가락: 메모를 한 번 누르면 나타남
 * 메모 종이 안에 넣지 않은 이유: 실이 종이보다 위에 그려져서, 버튼을 누르려다 실이 눌리기 때문입니다.
 * 그래서 실과 압정보다 위에 있는 별도의 층(index.html의 #note-actions)에 둡니다.
 */
App.actions = (() => {
  const { $, state, notes } = App;
  const frame = $('note-actions'); // 메모와 같은 크기로 겹쳐 놓는 투명한 틀
  const bar = frame.querySelector('.note-actions');
  const buttons = Object.fromEntries([...bar.children].map((button) => [button.dataset.act, button]));
  let hovered = null; // 마우스가 올라가 있는 메모 id
  let shown = null;   // 지금 버튼이 붙어 있는 메모 id

  // 버튼마다 하는 일
  const WORK = {
    edit: (id) => App.inline.start(id),
    shelf: (id) => App.shelf.toggle(id),
    ask: (id) => App.ask.openFor(id),
    remove: (id) => notes.remove(id),
  };

  // 버튼을 띄울 메모: 마우스가 올라간 메모, 없으면 눌러서 고른 메모
  function target() {
    const isBusy = App.tools.current() !== 'select' || App.links.getFrom() || $('board').classList.contains('dragging');
    const id = hovered || document.activeElement?.dataset?.note;
    return !isBusy && state.notes.has(id) && App.inline.current() !== id ? id : null;
  }

  // 버튼 줄을 메모의 폭에 맞춥니다
  function fit(box, isText) {
    const zoom = App.view.zoomNow(), k = Math.max(1, 1 / zoom); // k: 축소된 만큼 글자를 키우는 배율
    // 글은 종이가 없어 폭이 넓기만 하므로, 글이 시작하는 곳에 메모만 한 폭(200)으로 붙입니다
    const memo = isText ? { ...box, x: box.x + 12, w: 200 } : box;
    const w = Math.max(memo.w, 64 * k); // 보드를 아주 많이 축소했을 때만 메모보다 조금 넓게
    Object.assign(frame.style, {
      left: memo.x - (w - memo.w) / 2 + 'px', top: memo.y + 'px', width: w + 'px', height: memo.h + 'px',
      transform: isText ? '' : notes.paperOf(shown).style.transform,
    });
    frame.style.setProperty('--k', k);
    frame.classList.toggle('compact', w / k < 140); // 화면에서 140픽셀보다 좁으면 두 줄
    putBar({ x: memo.x - (w - memo.w) / 2, y: memo.y, w, h: memo.h });
  }

  // 버튼 줄을 메모의 아래 → 안쪽 → 위 순서로 대 보고, 다른 메모나 화면의 막대에 걸리지 않는 첫 자리에 둡니다
  function putBar(memo) {
    const h = bar.offsetHeight, board = $('board').getBoundingClientRect();
    const high = App.view.toWorld(0, board.top + App.view.headerRoom()).y;
    const low = App.view.toWorld(0, board.bottom - (window.innerWidth <= 700 ? 198 : 76)).y;
    const others = [...state.notes.keys()].filter((id) => id !== shown).map(notes.boxOf);
    const tops = { below: memo.y + memo.h, inside: memo.y + memo.h - h, above: memo.y - h }; // 자리마다 버튼 줄의 윗변
    const isOnScreen = (y) => y >= high && y + h <= low;
    const isFree = (y) => others.every((o) => o.x >= memo.x + memo.w || o.x + o.w <= memo.x || o.y >= y + h || o.y + o.h <= y);
    const isGood = {
      below: isOnScreen(tops.below) && isFree(tops.below),
      inside: isOnScreen(tops.inside) && h < memo.h * 0.45, // 메모를 절반 가까이 가리면 안쪽은 피하기
      above: isOnScreen(tops.above) && isFree(tops.above),
    };
    // 좋은 자리가 없으면: 아래가 화면 밖이면 안쪽, 아니면 그냥 아래
    const spot = Object.keys(isGood).find((name) => isGood[name]) || (isOnScreen(tops.below) ? 'below' : 'inside');
    frame.classList.toggle('inside', spot === 'inside');
    frame.classList.toggle('above', spot === 'above');
  }

  function draw() {
    shown = target();
    frame.hidden = !shown;
    if (!shown) return;
    const note = state.notes.get(shown), box = notes.boxOf(shown);
    fit(box, note.kind === 'text');
    buttons.shelf.textContent = note.shelf ? '빼기' : '담기';
    for (const button of bar.children) button.setAttribute('aria-label', `${notes.nameOf(note)} ${button.textContent}`);
  }

  // 마우스 아래의 메모 찾기. 실이나 이름표가 겹쳐 있어도 그 아래 메모까지 봅니다
  $('board').addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') hovered = null;
    else if (!bar.contains(e.target)) {
      hovered = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest('[data-note]')).find(Boolean)?.dataset.note || null;
    }
    draw();
  });
  $('board').addEventListener('pointerleave', () => { hovered = null; draw(); });

  // 누르기와 끌기를 구별하려고 누른 자리를 적어 둡니다. (끄는 일은 gestures.js가 메모를 끌 때처럼 합니다)
  let pressed = null;
  bar.addEventListener('pointerdown', (e) => { pressed = { x: e.clientX, y: e.clientY }; });
  const wasDragged = (e) => e.detail > 0 && pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) >= 5;
  // 누를 때 메모의 초점이 풀리지 않게
  bar.addEventListener('mousedown', (e) => e.preventDefault());
  bar.addEventListener('click', (e) => {
    e.stopPropagation();
    const act = e.target.closest('[data-act]')?.dataset.act, id = shown;
    if (!act || !id || wasDragged(e)) return; // 끌고 난 뒤에 [삭제]가 눌리지 않게
    App.inline.end(); // 다른 메모를 쓰던 중이었으면 저장하고 마치기
    if (state.notes.has(id)) WORK[act](id);
    draw();
  });

  // 버튼을 띄울지가 바뀔 수 있는 순간마다 다시 그립니다
  for (const type of ['focusin', 'click', 'pointerup', 'pointercancel']) document.addEventListener(type, draw);
  document.addEventListener('focusout', () => setTimeout(draw)); // 초점이 옮겨 간 다음에
  state.onChange(draw);

  // 누른 것이 버튼 줄이면, 그 버튼이 붙어 있는 메모 종이
  const paperUnder = (el) => (bar.contains(el) && shown ? notes.paperOf(shown) : null);

  return { draw, bar, paperUnder };
})();
