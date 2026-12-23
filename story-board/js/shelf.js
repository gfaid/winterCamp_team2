/* shelf.js — 오른쪽 사이드바입니다. 골라 담은 메모를 다른 화면에서도 꺼내 씁니다.
 *
 * 담아도 메모는 보드에 그대로 있습니다. 메모에 shelf(담은 시각)를 적어 둘 뿐이에요.
 * 같은 메모를 가리키므로, 한 곳에서 고치면 모든 화면에서 함께 바뀝니다.
 */
App.shelf = (() => {
  const { $, state } = App;
  const box = $('shelf'), list = $('shelf-list');
  const isWide = () => window.innerWidth > 900; // 좁은 화면에서는 사이드바가 화면을 덮습니다
  let dragged = null; // 사이드바에서 끌고 있는 메모 id

  /* ── 열고 닫기 ── */
  function setOpen(open) {
    box.hidden = !open;
    document.body.classList.toggle('shelf-open', open);
    $('shelf-toggle').setAttribute('aria-expanded', open);
    try { localStorage.setItem('shelf-open', open ? '1' : ''); } catch {}
  }
  // 사이드바 안의 두 탭: kept(담은 메모), ask(질문 받기)
  function setTab(name) {
    for (const button of $('shelf-tabs').children) button.setAttribute('aria-current', button.dataset.tab === name ? 'page' : 'false');
    $('shelf-kept').hidden = name !== 'kept';
    $('shelf-ask').hidden = name !== 'ask';
  }
  for (const button of $('shelf-tabs').children) button.onclick = () => setTab(button.dataset.tab);
  function show(name) { setTab(name); setOpen(true); }

  $('shelf-toggle').onclick = () => setOpen(box.hidden);
  $('shelf-close').onclick = () => setOpen(false);
  try { setOpen(isWide() && localStorage.getItem('shelf-open') === '1'); } catch { setOpen(false); }

  /* ── 담기와 빼기 ── */
  function toggle(id) {
    const note = state.notes.get(id);
    if (!note) return;
    const shelf = note.shelf ? null : Date.now();
    state.commit([state.change('notes', id, { ...note, shelf })]);
    if (shelf && isWide()) show('kept');
    App.toast(shelf ? '사이드바에 담았어요' : '사이드바에서 뺐어요', true);
  }
  const add = (id) => { if (!state.notes.get(id)?.shelf) toggle(id); };
  const shelved = () => [...state.notes.values()].filter((n) => n.shelf).sort((a, b) => a.shelf - b.shelf);

  /* ── 메모 카드: 사이드바, 챕터, 시나리오가 함께 씁니다 ──
   * actions: [버튼 글자, 눌렀을 때 할 일] 목록 */
  function makeCard(note, actions) {
    const card = document.createElement('article');
    card.className = `card ${App.KINDS[note.kind] ? note.kind : 'idea'}`;
    const add = (tag, text) => {
      const el = document.createElement(tag);
      el.textContent = text;
      card.append(el);
    };
    if (note.photo) card.append(App.notes.makeImage(note.photo));
    if (note.title) add('h3', note.title);
    if (note.body) add('p', note.body);
    if (!note.title && !note.body && !note.photo) add('p', '빈 메모');
    const tags = App.tags.makeRow(note);
    if (tags) card.append(tags);
    const row = document.createElement('div');
    row.className = 'card-actions';
    for (const [text, run] of actions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.setAttribute('aria-label', `${App.notes.nameOf(note)}: ${text}`);
      button.onmousedown = (e) => e.preventDefault(); // 글 쓰던 칸의 커서를 지킵니다
      button.onclick = run;
      row.append(button);
    }
    card.append(row);
    return card;
  }

  // 화면에 따라 메모로 할 수 있는 일이 달라집니다
  function actionsFor(note) {
    const page = App.pages.current(), chapter = App.chapters.selected();
    const actions = [];
    if (page === 'board') actions.push(['보드에서 찾기', () => { App.view.centerOn(note); if (!isWide()) setOpen(false); }]);
    if (page === 'draft' && chapter) actions.push(['본문에 넣기', () => App.draft.insert(note.id)]);
    if (page !== 'board' && chapter && !(chapter.notes || []).includes(note.id)) {
      actions.push([page === 'draft' ? '참고로 붙이기' : `${App.chapters.nameOf(chapter)}에 넣기`, () => App.chapters.attach(chapter.id, note.id)]);
    }
    actions.push(['수정', () => {
      if (page !== 'board') return App.editor.openNote(note.id); // 다른 화면에서는 보드가 안 보이니 큰 창으로
      if (!isWide()) setOpen(false);
      App.kinds.edit(note.id);
    }], ['빼기', () => toggle(note.id)]);
    return actions;
  }

  let drawn = '';
  function draw() {
    const notes = shelved();
    $('shelf-toggle').textContent = notes.length ? `사이드바 ${notes.length}` : '사이드바';
    // 보이는 내용이 같으면 다시 만들지 않습니다 (누르고 있던 버튼이 사라지지 않게)
    const key = JSON.stringify([App.pages.current(), App.chapters.selected(), notes].map((v) => (v?.draft ? { ...v, draft: 0, summary: 0 } : v)));
    if (key === drawn) return;
    drawn = key;
    $('shelf-empty').hidden = notes.length > 0;
    list.replaceChildren(...notes.map((note) => {
      const card = makeCard(note, actionsFor(note));
      card.draggable = true;
      card.ondragstart = (e) => { dragged = note.id; e.dataTransfer.setData('text/plain', App.notes.nameOf(note)); };
      card.ondragend = () => { dragged = null; };
      return card;
    }));
  }
  state.onChange(draw);

  // 화면의 한 점이 사이드바 위인지 (보드에서 메모를 끌어다 놓을 때 확인)
  function contains(x, y) {
    if (box.hidden) return false;
    const r = box.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  const width = () => (box.hidden || !isWide() ? 0 : box.offsetWidth + 16); // 보드가 비켜 줄 너비

  return { show, toggle, add, makeCard, contains, width, dragged: () => dragged };
})();
