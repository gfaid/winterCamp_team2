/* editor.js — 메모 편집 창과 실 편집 창입니다. 쓰는 동안 자동으로 저장합니다. */
App.editor = (() => {
  const { $, state } = App;
  const noteDialog = $('note-dialog'), linkDialog = $('link-dialog');

  // 고르기 버튼들(메모 종류, 실 색깔)을 만듭니다
  function makeChoices(box, name, choices) {
    for (const [value, text] of Object.entries(choices)) {
      const label = document.createElement('label');
      const input = Object.assign(document.createElement('input'), { type: 'radio', name, value, id: `${name}-${value}` });
      const span = document.createElement('span');
      span.className = value;
      span.textContent = text;
      label.append(input, span);
      box.append(label);
    }
  }
  makeChoices($('note-kinds'), 'note-kind', App.KINDS);
  makeChoices($('link-colors'), 'link-color', App.COLORS);
  makeChoices($('link-arrows'), 'link-arrow', App.ARROWS);
  const picked = (name) => document.querySelector(`input[name=${name}]:checked`)?.value;

  /* 편집 한 번(열기 → 닫기)을 되돌리기 한 칸으로 묶기 위한 공통 도구 */
  function makeSession(table) {
    let id = null, before = null, extra = [], timer = 0;
    const saveNow = () => { clearTimeout(timer); timer = 0; if (id && state[table].has(id)) App.storage.save(table, id, state[table].get(id)); };
    return {
      get id() { return id; },
      get isNew() { return !before; },
      begin(newId, isNew = false, extraChanges = []) {
        id = newId; before = isNew ? null : state[table].get(id); extra = extraChanges;
      },
      update(fields) { // 화면은 바로, 저장은 0.5초 쉬었을 때
        if (!id || !state[table].has(id)) return;
        App.storage.hold(table, id);
        state.put(table, id, { ...state[table].get(id), ...fields });
        state.emit();
        clearTimeout(timer);
        timer = setTimeout(saveNow, 500);
      },
      end() { // 바뀐 게 있으면 저장하고 되돌리기에 기록
        if (timer) saveNow();
        const after = state[table].get(id);
        if (after && JSON.stringify(after) !== JSON.stringify(before)) {
          saveNow();
          extra.forEach((c) => App.storage.save(c.table, c.id, c.after));
          state.remember([{ table, id, before, after }, ...extra]);
        }
        clearTimeout(timer); App.storage.release(table, id); id = null;
      },
      handOver() { // 아직 빈 새 메모를 다른 편집 화면으로 넘깁니다
        clearTimeout(timer); timer = 0; App.storage.release(table, id); id = null;
        return extra;
      },
      cancel() { // 아무것도 안 쓴 새 메모는 흔적 없이 치웁니다
        clearTimeout(timer);
        [...extra, { table, id }].forEach((c) => { state.put(c.table, c.id, null); App.storage.save(c.table, c.id, null); });
        id = null; state.emit();
      },
    };
  }
  const noteEdit = makeSession('notes'), linkEdit = makeSession('links');

  /* ── 메모 ── */
  let tagField = null; // 열 때마다 새로 만드는 태그 입력칸
  function showTags(note) {
    tagField = App.tags.makeField(note.tags || [], (tags) => noteEdit.update({ tags }));
    $('note-tags').replaceChildren(tagField.box);
    $('note-tags').hidden = note.kind !== 'person';
  }
  // 적다 만 태그까지 저장한 뒤 편집을 마칩니다
  function flushTags() { if (tagField && !$('note-tags').hidden) tagField.flush(); }

  function openNote(id, isNew, extra) {
    const note = state.notes.get(id);
    if (!note) return;
    noteEdit.begin(id, isNew, extra);
    $('note-title').value = note.title;
    $('note-body').value = note.body;
    $('note-kind-' + (App.KINDS[note.kind] ? note.kind : 'idea')).checked = true;
    $('photo-message').textContent = '';
    showPhoto(note.photo);
    showTags(note);
    showLinked(id);
    if (!noteDialog.open) noteDialog.showModal();
    if (isNew) $('note-title').focus();
  }

  function showPhoto(photo) {
    $('note-photo').hidden = $('photo-remove').hidden = !photo;
    if (photo) $('note-photo').src = App.photos.urlOf(photo);
    else $('note-photo').removeAttribute('src');
  }
  function setPhoto(photo) { showPhoto(photo); noteEdit.update({ photo }); $('photo-message').textContent = ''; }

  function showLinked(id) {
    const items = state.linksOf(id).map((link) => {
      const otherId = link.from === id ? link.to : link.from;
      const other = state.notes.get(otherId);
      if (!other) return null; // 도형과 이어진 선은 목록에서 뺍니다
      const li = document.createElement('li'), button = document.createElement('button');
      button.type = 'button';
      button.className = 'plain';
      button.textContent = App.notes.nameOf(other) + (link.label ? ` (${link.label})` : '');
      button.onclick = () => { flushTags(); noteEdit.end(); App.view.centerOn(other); openNote(otherId); };
      li.append(button);
      return li;
    }).filter(Boolean);
    $('note-links').hidden = !items.length;
    $('note-links').querySelector('ul').replaceChildren(...items);
  }

  const readNote = () => {
    noteEdit.update({ title: $('note-title').value, body: $('note-body').value, kind: picked('note-kind') });
    $('note-tags').hidden = picked('note-kind') !== 'person'; // 태그는 인물에게만
  };
  for (const id of ['note-title', 'note-body', 'note-kinds']) $(id).addEventListener('input', readNote);

  $('photo-file').onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = ''; // 같은 사진을 다시 골라도 반응하도록
    if (file) await attachHere(file);
  };
  async function attachHere(file) {
    $('photo-message').textContent = '사진을 붙이는 중';
    await App.photos.attach(noteEdit.id, file);
    // 실패했을 때도 창 안에서 알 수 있도록 알림 문구를 옮겨 적습니다
    $('photo-message').textContent = App.$('toast').querySelector('span').textContent;
  }
  $('photo-remove').onclick = () => setPhoto(null);

  $('note-delete').onclick = () => {
    const { id, isNew } = noteEdit;
    if (isNew) noteEdit.cancel(); else { noteEdit.end(); App.notes.remove(id); }
    noteDialog.close();
  };
  noteDialog.addEventListener('close', () => {
    if (!noteEdit.id) return;
    flushTags();
    const note = state.notes.get(noteEdit.id);
    const isBlank = note && !note.title.trim() && !note.body.trim() && !note.photo && !App.tags.of(note).length;
    if (noteEdit.isNew && isBlank) noteEdit.cancel(); else noteEdit.end();
  });

  /* ── 실 ── */
  function openLink(id) {
    const link = state.links.get(id);
    if (!link) return;
    linkEdit.begin(id);
    $('link-names').textContent = `${App.shapes.nameOf(link.from)} → ${App.shapes.nameOf(link.to)}`;
    $('link-arrow-' + (App.ARROWS[link.arrow] ? link.arrow : 'none')).checked = true;
    $('link-label').value = link.label;
    $('link-color-' + (App.COLORS[link.color] ? link.color : 'red')).checked = true;
    linkDialog.showModal();
    $('link-label').focus();
  }
  const readLink = () => linkEdit.update({ label: $('link-label').value.trim(), color: picked('link-color'), arrow: picked('link-arrow') });
  $('link-label').addEventListener('input', readLink);
  $('link-colors').addEventListener('input', readLink);
  $('link-arrows').addEventListener('input', readLink);
  $('link-delete').onclick = () => {
    const { id } = linkEdit;
    linkEdit.end();
    state.commit([state.change('links', id, null)]);
    App.toast('연결을 끊었어요', true);
    linkDialog.close();
  };
  linkDialog.addEventListener('close', () => { if (linkEdit.id) linkEdit.end(); });

  // 창 바깥(어두운 부분)을 누르면 닫기.
  // 누르는 순간이 아니라 손을 뗀 뒤(click)에 닫아야, 그 클릭이 뒤의 보드로 새지 않습니다.
  function closeOnOutside(dialog) {
    // 완료 버튼과 Enter. claude.ai는 폼 제출(submit)을 막을 수 있어서, 제출에 기대지 않고 직접 닫습니다.
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || e.defaultPrevented || !e.target.matches('input:not([type=file])')) return;
      e.preventDefault();
      dialog.close();
    });
    let startedOutside = false; // 글을 끌어서 고르다 밖에서 손을 뗀 경우와 구분
    dialog.addEventListener('pointerdown', (e) => { startedOutside = e.target === dialog && isOutside(dialog, e); });
    dialog.addEventListener('click', (e) => {
      if (!startedOutside || e.target !== dialog || !isOutside(dialog, e)) return;
      App.gestures.markClosed(); // close 신호는 조금 늦게 오므로 바로 표시해 둡니다
      dialog.close();
    });
    dialog.addEventListener('close', () => App.gestures.markClosed());
  }
  [noteDialog, linkDialog].forEach(closeOnOutside);
  function isOutside(dialog, e) {
    const box = dialog.getBoundingClientRect();
    return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  }

  return {
    makeSession, makeChoices, picked, closeOnOutside, openNote, openLink, setPhoto, attachHere,
    isOpen: (id) => noteDialog.open && (id === undefined || noteEdit.id === id),
  };
})();
