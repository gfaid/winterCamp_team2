/* chapters.js — 챕터 정리 화면입니다. 줄거리를 적고 메모를 챕터별로 나눠 넣습니다.
 *
 * 챕터 하나: { id, order, title, summary, draft, notes: [메모 id, ...], act }
 * summary(줄거리)는 여기서, draft(본문)는 시나리오 화면(draft.js)에서 씁니다.
 * 이 파일은 챕터를 다루는 기능과 "목록" 보기를 맡고, "기승전결" 보기는 acts.js가 맡습니다.
 */
App.chapters = (() => {
  const { $, state } = App;
  const list = $('chapter-list');
  const cards = new Map(); // 챕터 id → 화면 요소들
  const session = App.editor.makeSession('chapters');
  let selectedId = null;

  // 순서: 기 → 승 → 전 → 결 → 아직 안 정함. 같은 칸 안에서는 order가 작은 것부터
  const ACT_NAMES = [...Object.keys(App.ACTS), ''];
  const actOf = (chapter) => (App.ACTS[chapter.act] ? chapter.act : '');
  const sorted = () => [...state.chapters.values()].sort((a, b) => ACT_NAMES.indexOf(actOf(a)) - ACT_NAMES.indexOf(actOf(b)) || a.order - b.order);
  const selected = () => state.chapters.get(selectedId) || sorted()[0] || null;
  const nameOf = (chapter) => chapter.title || `${sorted().findIndex((c) => c.id === chapter.id) + 1}장`;
  function select(id) {
    if (selected()?.id === id) return;
    selectedId = id;
    state.emit();
  }

  /* ── 글자 고치기 (시나리오 화면도 함께 씀) ── */
  function edit(id, fields) {
    if (session.id !== id) { stopEdit(); session.begin(id); }
    session.update(fields);
  }
  function stopEdit() { if (session.id) session.end(); }

  /* ── 챕터 만들기, 순서 바꾸기, 삭제 ── */
  function commit(id, fields) {
    stopEdit();
    state.commit([state.change('chapters', id, fields && { ...state.chapters.get(id), ...fields })]);
  }
  function create(act = '') {
    stopEdit();
    const id = state.newId();
    selectedId = id;
    const order = Math.max(0, ...sorted().map((c) => c.order)) + 1;
    commit(id, { id, order, title: '', summary: '', draft: '', notes: [], act });
    return id;
  }
  // 줄 세운 챕터들에 1, 2, 3… 번호를 다시 매깁니다. 바뀐 챕터만 저장하고, 되돌리기는 한 칸입니다.
  function renumber(line) {
    const changes = line.map((chapter, i) => ({ ...chapter, order: i + 1 })).filter((chapter) => {
      const old = state.chapters.get(chapter.id);
      return old.order !== chapter.order || actOf(old) !== actOf(chapter);
    });
    if (changes.length) state.commit(changes.map((chapter) => state.change('chapters', chapter.id, chapter)));
  }
  // 챕터를 act 칸으로 옮깁니다. beforeId가 있으면 그 챕터 앞에, 없으면 칸의 맨 뒤에
  function place(id, act, beforeId) {
    stopEdit();
    const chapter = { ...state.chapters.get(id), act };
    const others = sorted().filter((c) => c.id !== id);
    let at = others.findIndex((c) => c.id === beforeId);
    // 맨 뒤: 이 칸보다 뒤에 있는 칸의 첫 챕터 앞자리
    if (at < 0) at = others.findIndex((c) => ACT_NAMES.indexOf(actOf(c)) > ACT_NAMES.indexOf(act));
    if (at < 0) at = others.length;
    renumber([...others.slice(0, at), chapter, ...others.slice(at)]);
  }
  // 목록에서 위로·아래로. 이웃이 다른 칸이면 자리는 그대로 두고 그 칸으로 들어갑니다.
  function move(id, step) {
    stopEdit();
    const line = sorted(), i = line.findIndex((c) => c.id === id), other = line[i + step];
    if (!other) return;
    if (actOf(other) !== actOf(line[i])) line[i] = { ...line[i], act: actOf(other) };
    else [line[i], line[i + step]] = [other, line[i]];
    renumber(line);
  }
  function remove(id) {
    commit(id, null);
    App.toast('챕터를 삭제했어요', true);
  }

  /* ── 메모 넣고 빼기 ── */
  function attach(id, noteId) {
    const chapter = state.chapters.get(id);
    if (!chapter || (chapter.notes || []).includes(noteId)) return;
    commit(id, { notes: [...(chapter.notes || []), noteId] });
    App.toast(`${nameOf(chapter)}에 메모를 넣었어요`, true);
  }
  const detach = (id, noteId) => commit(id, { notes: state.chapters.get(id).notes.filter((n) => n !== noteId) });

  // 챕터에 든 메모 카드들을 그립니다. 내용이 그대로면 건너뜁니다.
  function drawNotes(box, chapter) {
    const notes = (chapter.notes || []).map((id) => state.notes.get(id)).filter(Boolean);
    const key = chapter.id + JSON.stringify(notes);
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.replaceChildren(...notes.map((note) => App.shelf.makeCard(note, [
      ['수정', () => App.editor.openNote(note.id)],
      ['빼기', () => detach(chapter.id, note.id)],
    ])));
    if (!notes.length) box.textContent = '사이드바의 메모를 여기로 끌어 오거나, 메모의 넣기 버튼을 누르세요.';
  }

  /* ── 화면 그리기 ── */
  function makeCard(id) {
    const el = $('chapter-template').content.firstElementChild.cloneNode(true);
    const find = (name) => el.querySelector(`[data-part=${name}]`);
    const parts = Object.fromEntries(['number', 'title', 'summary', 'notes', 'up', 'down', 'write', 'remove'].map((n) => [n, find(n)]));
    el.dataset.chapter = id;
    el.addEventListener('focusin', () => select(id));
    el.addEventListener('click', () => select(id));
    parts.title.oninput = () => edit(id, { title: parts.title.value });
    parts.summary.oninput = () => { edit(id, { summary: parts.summary.value }); App.pages.grow(parts.summary); };
    parts.title.onblur = parts.summary.onblur = stopEdit;
    parts.up.onclick = () => move(id, -1);
    parts.down.onclick = () => move(id, 1);
    parts.write.onclick = () => { select(id); App.pages.show('draft'); };
    parts.remove.onclick = (e) => { e.stopPropagation(); remove(id); };
    return { el, ...parts };
  }

  // 지금 쓰고 있는 칸은 건드리지 않아야 커서와 한글 조합이 끊기지 않습니다
  function setValue(field, value) {
    if (field === document.activeElement || field.value === value) return;
    field.value = value;
    if (field.tagName === 'TEXTAREA') App.pages.grow(field);
  }

  function draw() {
    if (App.pages.current() !== 'chapters' || App.acts.isOn()) return;
    const all = sorted();
    for (const [id, card] of cards) if (!state.chapters.has(id)) { cards.delete(id); card.el.remove(); }
    all.forEach((chapter, i) => {
      if (!cards.has(chapter.id)) cards.set(chapter.id, makeCard(chapter.id));
      const card = cards.get(chapter.id);
      if (list.children[i] !== card.el) list.insertBefore(card.el, list.children[i] || null);
      card.number.textContent = `${App.ACTS[actOf(chapter)] ? App.ACTS[chapter.act].name + ' · ' : ''}${i + 1}장`;
      setValue(card.title, chapter.title || '');
      setValue(card.summary, chapter.summary || '');
      drawNotes(card.notes, chapter);
      card.up.disabled = i === 0;
      card.down.disabled = i === all.length - 1;
      card.el.classList.toggle('selected', selected()?.id === chapter.id);
    });
    $('chapters-empty').hidden = all.length > 0 || !App.storage.isReady();
  }
  state.onChange(draw);
  App.pages.onShow(() => { stopEdit(); draw(); cards.forEach((card) => App.pages.grow(card.summary)); });

  const createAndFocus = () => cards.get(create())?.title.focus();
  $('chapter-new').onclick = $('chapters-empty-new').onclick = () => createAndFocus();

  // 사이드바에서 끌어온 메모를 챕터에 놓기
  list.addEventListener('drop', (e) => {
    const id = e.target.closest('[data-chapter]')?.dataset.chapter;
    if (id && App.shelf.dragged()) attach(id, App.shelf.dragged());
  });

  return { sorted, selected, select, nameOf, edit, stopEdit, create, place, remove, actOf, attach, drawNotes, setValue };
})();
