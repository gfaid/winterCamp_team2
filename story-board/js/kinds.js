/* kinds.js — 왼쪽 아래의 종류 버튼입니다. 누르면 그 종류의 카드만 모아 띄웁니다.
 *
 * 보드의 메모는 숨기지 않습니다. 같은 메모를 목록으로 한 번 더 보여 줄 뿐이에요.
 * 카드를 누르면 보드에서 그 메모가 있는 자리로 이동합니다.
 */
App.kinds = (() => {
  const { $, state } = App;
  const bar = $('kinds'), panel = $('kind-panel'), list = $('kind-list');
  const buttons = new Map(); // 종류 → { button, count }
  let now = null;            // 지금 펼친 종류. 닫혀 있으면 null
  let tag = null;            // 인물 목록에서 고른 태그. null이면 전체
  let drawn = '';            // 마지막으로 그린 내용 (같으면 다시 그리지 않으려고)

  /* ── 버튼 만들기 ── */
  for (const [kind, name] of Object.entries(App.KINDS)) {
    const button = document.createElement('button'), count = document.createElement('span');
    button.type = 'button';
    button.className = kind; // 메모와 같은 색 점을 붙이는 데 씁니다
    button.dataset.kind = kind;
    button.setAttribute('aria-controls', 'kind-panel');
    button.append(name, count);
    button.onclick = () => open(now === kind ? null : kind); // 다시 누르면 닫기
    bar.append(button);
    buttons.set(kind, { button, count });
  }

  function open(kind) {
    now = kind;
    tag = null;
    panel.hidden = !kind;
    draw();
    list.scrollTop = 0;
  }
  $('kind-close').onclick = () => { const { button } = buttons.get(now); open(null); button.focus(); };
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('kind-close').click(); });

  /* ── 보드에서 찾기 ── */
  function find(id) {
    const note = state.notes.get(id);
    if (!note) return;
    if (window.innerWidth <= 700) open(null); // 좁은 화면에서는 목록이 메모를 가리므로 닫기
    App.view.centerOn(note);
    // 어느 메모인지 알 수 있게 테두리를 잠깐 반짝입니다
    App.notes.paperOf(id)?.animate(
      [{ outline: '4px solid #b84a32', outlineOffset: '5px' }, { outline: '4px solid #b84a3200', outlineOffset: '5px' }],
      { duration: 1800, easing: 'ease-in' },
    );
  }

  // 메모가 있는 자리로 가서 바로 고칩니다 (태그 창도 메모 옆에 뜹니다)
  function edit(id) { find(id); App.inline.start(id); }

  function makeCard(note) {
    const card = App.shelf.makeCard(note, [['보드에서 찾기', () => find(note.id)], ['수정', () => edit(note.id)]]);
    card.onclick = (e) => { if (!e.target.closest('button')) find(note.id); }; // 카드 아무 데나 눌러도 찾기
    return card;
  }

  /* ── 태그로 골라 보기 (인물에만 있습니다) ── */
  function drawTags(notes) {
    const box = $('kind-tags'), hadFocus = box.contains(document.activeElement);
    const counts = App.tags.count(notes);
    if (!counts.some(([name]) => name === tag)) tag = null; // 고른 태그가 사라졌으면 전체로
    box.hidden = !counts.length;
    box.replaceChildren(...[[null, notes.length], ...counts].map(([name, count]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${name ?? '전체'} ${count}`;
      button.setAttribute('aria-pressed', name === tag);
      button.onclick = () => { tag = name; draw(); list.scrollTop = 0; };
      return button;
    }));
    if (hadFocus) box.querySelector('[aria-pressed=true]')?.focus();
  }

  /* ── 그리기 ── */
  function draw() {
    const groups = Object.fromEntries(Object.keys(App.KINDS).map((kind) => [kind, []]));
    for (const note of state.notes.values()) (groups[note.kind] || groups.idea).push(note);
    for (const [kind, { button, count }] of buttons) {
      count.textContent = groups[kind].length;
      button.setAttribute('aria-expanded', kind === now);
    }
    if (!now) return;

    // 위치(x, y, z)만 바뀐 것은 목록과 상관없으니 빼고 비교합니다
    const key = JSON.stringify([now, tag, groups[now].map(({ x, y, z, ...rest }) => rest)]);
    if (key === drawn) return;
    drawn = key;
    drawTags(groups[now]);
    const shown = tag === null ? groups[now] : groups[now].filter((note) => App.tags.of(note).includes(tag));
    const name = App.KINDS[now];
    $('kind-title').textContent = `${name} ${shown.length}개`;
    $('kind-empty').hidden = groups[now].length > 0;
    $('kind-empty').textContent = `아직 없어요. 메모의 '수정'을 누르고 종류를 '${name}'로 바꾸면 여기에 모여요.`;
    list.replaceChildren(...shown.map(makeCard));
  }
  state.onChange(draw);

  return { open, edit };
})();
