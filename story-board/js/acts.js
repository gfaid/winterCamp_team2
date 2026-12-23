/* acts.js — 챕터 정리 화면의 "기승전결" 보기입니다. 챕터를 네 칸에 나눠 담습니다.
 *
 * 챕터의 act에 어느 칸인지만 적어 둡니다. ('gi' / 'seung' / 'jeon' / 'gyeol', 없으면 아직 안 정함)
 * 예전 목록 보기(chapters.js)와 같은 챕터를 보여 주므로, 어느 쪽에서 고쳐도 함께 바뀝니다.
 * 칸 이름과 순서는 state.js의 App.ACTS에 있습니다. 거기만 고치면 5단계 같은 구조로도 바꿀 수 있어요.
 */
App.acts = (() => {
  const { $, state, chapters } = App;
  const NONE = ''; // "아직 안 정함" 칸의 이름
  const cards = new Map();   // 챕터 id → 화면 요소들
  const columns = new Map(); // 칸 이름 → { el, list, count }
  let dragged = null;        // 끌고 있는 챕터 id
  let isOn = true;           // true면 기승전결, false면 목록
  try { isOn = localStorage.getItem('chapter-view') !== 'list'; } catch {}

  /* ── 보기 바꾸기 ── */
  function show(on) {
    chapters.stopEdit();
    isOn = on;
    try { localStorage.setItem('chapter-view', on ? 'acts' : 'list'); } catch {}
    state.emit();
    growAll();
  }
  $('view-acts').onclick = () => show(true);
  $('view-list').onclick = () => show(false);
  // 숨어 있던 칸은 높이를 잴 수 없었으므로, 보일 때 글 길이에 맞춰 다시 늘립니다
  const growAll = () => $('chapters').querySelectorAll('textarea').forEach((el) => { if (el.offsetParent) App.pages.grow(el); });

  /* ── 칸 만들기 ── */
  function makeColumn(act, { name, ask }) {
    const el = $('act-template').content.firstElementChild.cloneNode(true);
    const find = (part) => el.querySelector(`[data-part=${part}]`);
    el.dataset.act = act;
    el.classList.toggle('act-none', act === NONE);
    find('name').textContent = name;
    find('ask').textContent = ask;
    find('add').hidden = act === NONE;
    find('add').setAttribute('aria-label', `${name}에 챕터 추가`);
    find('add').onclick = () => {
      const id = chapters.create(act);
      cards.get(id)?.title.focus();
    };
    columns.set(act, { el, list: find('list'), count: find('count') });
    $('act-board').append(el);
  }
  makeColumn(NONE, { name: '아직 안 정함', ask: '챕터를 아래 칸으로 끌거나, 카드에서 칸을 골라 주세요.' });
  for (const [act, info] of Object.entries(App.ACTS)) makeColumn(act, info);

  /* ── 챕터 카드 만들기 ── */
  function makeCard(id) {
    const el = $('act-card-template').content.firstElementChild.cloneNode(true);
    const names = ['handle', 'number', 'title', 'summary', 'act', 'write', 'remove', 'more', 'count', 'notes'];
    const parts = Object.fromEntries(names.map((name) => [name, el.querySelector(`[data-part=${name}]`)]));
    el.dataset.chapter = id;
    el.addEventListener('focusin', () => chapters.select(id));
    el.addEventListener('click', () => chapters.select(id));
    parts.title.oninput = () => chapters.edit(id, { title: parts.title.value });
    parts.summary.oninput = () => { chapters.edit(id, { summary: parts.summary.value }); App.pages.grow(parts.summary); };
    parts.title.onblur = parts.summary.onblur = chapters.stopEdit;
    for (const [act, { name }] of Object.entries(App.ACTS)) parts.act.add(new Option(name, act));
    parts.act.add(new Option('안 정함', NONE));
    parts.act.onchange = () => chapters.place(id, parts.act.value);
    parts.write.onclick = () => { chapters.select(id); App.pages.show('draft'); };
    parts.remove.onclick = (e) => { e.stopPropagation(); chapters.remove(id); };

    // 입력칸의 글자를 고를 수 있게, 카드 전체가 아니라 윗줄의 손잡이만 끌 수 있습니다
    parts.handle.ondragstart = (e) => {
      chapters.stopEdit();
      dragged = id;
      e.dataTransfer.setData('text/plain', chapters.nameOf(state.chapters.get(id)));
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setDragImage(el, 20, 20);
      el.classList.add('dragging');
    };
    parts.handle.ondragend = () => { dragged = null; el.classList.remove('dragging'); clearMarks(); };
    return { el, ...parts };
  }

  /* ── 끌어다 놓기 ── */
  const clearMarks = () => $('act-board').querySelectorAll('.drop-here, .drop-before').forEach((el) => el.classList.remove('drop-here', 'drop-before'));
  // 마우스 높이보다 가운데가 아래에 있는 첫 카드. 그 카드의 앞에 끼워 넣습니다 (없으면 맨 뒤)
  function cardBelow(list, y) {
    return [...list.children].find((el) => {
      const box = el.getBoundingClientRect();
      return el.dataset.chapter !== dragged && y < box.top + box.height / 2;
    });
  }
  $('act-board').addEventListener('dragover', (e) => {
    if (!dragged) return; // 사이드바의 메모를 끄는 중이면 shelf.js가 맡습니다
    const column = e.target.closest('[data-act]');
    clearMarks();
    if (!column) return;
    e.preventDefault(); // 여기에 놓을 수 있다고 브라우저에 알림
    column.classList.add('drop-here');
    cardBelow(columns.get(column.dataset.act).list, e.clientY)?.classList.add('drop-before');
  });
  $('act-board').addEventListener('drop', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (dragged && act !== undefined) {
      e.preventDefault();
      const before = cardBelow(columns.get(act).list, e.clientY)?.dataset.chapter;
      chapters.place(dragged, act, before);
      return;
    }
    const id = e.target.closest('[data-chapter]')?.dataset.chapter;
    if (id && App.shelf.dragged()) chapters.attach(id, App.shelf.dragged()); // 메모를 챕터에 넣기
  });

  /* ── 그리기 ── */
  function draw() {
    if (App.pages.current() !== 'chapters') return;
    $('view-acts').setAttribute('aria-pressed', isOn);
    $('view-list').setAttribute('aria-pressed', !isOn);
    $('act-board').hidden = !isOn;
    $('chapter-list').hidden = $('chapter-new').hidden = isOn;
    if (!isOn) return;
    $('chapters-empty').hidden = true; // 빈 네 칸이 안내를 대신합니다

    for (const [id, card] of cards) if (!state.chapters.has(id)) { cards.delete(id); card.el.remove(); }
    const counts = new Map([...columns.keys()].map((act) => [act, 0]));
    chapters.sorted().forEach((chapter, i) => {
      const act = chapters.actOf(chapter), { list } = columns.get(act), place = counts.get(act);
      counts.set(act, place + 1);
      const isNew = !cards.has(chapter.id);
      if (isNew) cards.set(chapter.id, makeCard(chapter.id));
      const card = cards.get(chapter.id);
      // 자리가 다를 때만 옮깁니다 (쓰는 중인 칸의 커서를 지키려고)
      if (list.children[place] !== card.el) list.insertBefore(card.el, list.children[place] || null);
      card.number.textContent = `${i + 1}장`;
      chapters.setValue(card.title, chapter.title || '');
      chapters.setValue(card.summary, chapter.summary || '');
      card.act.value = act;
      const notes = (chapter.notes || []).filter((id) => state.notes.has(id)).length;
      card.count.textContent = notes ? `메모 ${notes}개` : '메모 넣기';
      chapters.drawNotes(card.notes, chapter);
      card.el.classList.toggle('selected', chapters.selected()?.id === chapter.id);
      if (isNew) App.pages.grow(card.summary);
    });
    for (const [act, { count }] of columns) count.textContent = counts.get(act) ? `챕터 ${counts.get(act)}개` : '';
    columns.get(NONE).el.hidden = !counts.get(NONE);
  }
  state.onChange(draw);
  App.pages.onShow(() => { draw(); growAll(); });

  return { isOn: () => isOn };
})();
