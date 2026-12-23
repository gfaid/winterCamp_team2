/* main.js — 버튼과 단축키를 연결하고 앱을 시작합니다. */
{
  const { $, state, view, notes, links, editor, photos, storage } = App;

  /* ── 짧은 알림 ── */
  let toastTimer;
  App.toast = (message, canUndo = false) => {
    const box = $('toast');
    box.querySelector('span').textContent = message;
    box.querySelector('button').hidden = !canUndo;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, 5000);
  };
  $('toast').querySelector('button').onclick = () => { state.undo(); $('toast').hidden = true; };

  /* ── 번뜩 떠오른 생각 바로 꽂기 ── */
  for (const [value, text] of Object.entries(App.KINDS)) $('quick-kind').add(new Option(text, value));
  const centerSpot = () => notes.freeSpot(view.toWorld(...view.screenCenter()));

  // 폼 제출(submit)은 claude.ai에서 막힐 수 있어, 버튼 누르기와 Enter를 직접 받습니다
  $('quick-form').onsubmit = (e) => e.preventDefault();
  $('quick-add').onclick = addQuick;
  $('quick-text').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addQuick(); } };
  function addQuick() {
    const text = $('quick-text').value.trim();
    if (!text) App.pages.show('board');
    if (!text) return showIfHidden(App.inline.newNote(centerSpot())); // 빈칸이면 보드에 바로 쓰기
    // 짧으면 제목, 길면 내용으로
    const fields = text.length <= 24 ? { title: text } : { body: text };
    const note = notes.make({ ...centerSpot(), ...fields, kind: $('quick-kind').value });
    state.commit([state.change('notes', note.id, note)]);
    $('quick-text').value = '';
    showIfHidden(note);
    if (App.pages.current() !== 'board') App.toast('보드에 꽂았어요', true);
  }
  function showIfHidden(note) {
    const a = document.querySelector(`[data-note="${note.id}"]`).getBoundingClientRect();
    const b = $('board').getBoundingClientRect();
    if (a.left < b.left || a.right > b.right - App.shelf.width() || a.top < b.top + view.headerRoom() || a.bottom > b.bottom - 60) view.centerOn(note);
  }

  /* ── 찾기: Enter를 누를 때마다 다음 결과로 ── */
  let turn = 0;
  $('search').oninput = (e) => { turn = 0; notes.setWords(e.target.value); };
  $('search').onkeydown = (e) => {
    if (e.key !== 'Enter' || e.isComposing) return; // isComposing: 한글 조합 중
    App.pages.show('board');
    const found = $('search').value.trim() ? notes.findAll() : [];
    if (found.length) view.centerOn(found[turn++ % found.length]);
    else App.toast('찾는 메모가 없어요');
  };

  /* ── 나머지 버튼 ── */
  $('undo').onclick = state.undo;
  $('redo').onclick = state.redo;
  $('zoom-in').onclick = () => view.zoom(1.25);
  $('zoom-out').onclick = () => view.zoom(0.8);
  $('zoom-fit').onclick = view.fit;
  $('connect-cancel').onclick = () => links.setFrom(null);
  $('empty-new').onclick = () => App.inline.newNote(centerSpot());
  $('empty-example').onclick = showExample;

  /* ── 단축키 ── */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { links.setFrom(null); App.select.clear(); if (App.tools.current() !== 'select') App.tools.use('select'); }
    if (editor.isOpen() || document.querySelector('dialog[open]') || e.target.matches('input, textarea, select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) state.redo(); else state.undo();
    }
  });

  /* ── 사진: 붙여넣기(Ctrl+V)와 끌어다 놓기 ── */
  document.addEventListener('paste', (e) => {
    const [file] = photos.imagesIn(e.clipboardData);
    if (!file || $('link-dialog').open) return;
    e.preventDefault();
    if (editor.isOpen()) editor.attachHere(file);
    else if (App.inline.current()) photos.attach(App.inline.current(), file);
    else if (App.pages.current() === 'board') photos.newNote(file, view.toWorld(...view.screenCenter()));
  });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', async (e) => {
    e.preventDefault(); // 막지 않으면 브라우저가 사진 파일을 열어 버려요
    const files = photos.imagesIn(e.dataTransfer);
    if (!files.length || App.pages.current() !== 'board') return;
    if (editor.isOpen()) return editor.attachHere(files[0]);
    const target = e.target.closest?.('[data-note]')?.dataset.note;
    if (target) return photos.attach(target, files[0]);
    const spot = view.toWorld(e.clientX, e.clientY);
    for (const file of files) await photos.newNote(file, spot);
  });

  // 저장이 끝나지 않았는데 창을 닫으려 하면 한 번 물어봅니다
  window.addEventListener('beforeunload', (e) => { if (storage.hasUnsaved()) e.preventDefault(); });

  /* ── 데이터가 바뀔 때마다 다시 그리기 ── */
  function drawControls() {
    $('undo').disabled = !state.canUndo();
    $('redo').disabled = !state.canRedo();
    $('empty').hidden = !storage.isReady() || state.notes.size + state.shapes.size > 0;
  }
  state.onChange(notes.draw); // 실은 메모와 도형의 위치를 쓰므로 그 둘을 먼저 그립니다
  state.onChange(App.shapes.draw);
  state.onChange(links.draw);
  state.onChange(drawControls);

  /* ── 예시 보드 (되돌리기로 한 번에 치울 수 있어요) ── */
  function showExample() {
    const rows = [
      ['person', '윤서하', '등대지기의 딸. 7년 만에 섬으로 돌아왔다.', -340, -190],
      ['person', '한도진', '실종 사건 담당 형사. 서하에게 숨기는 게 있다.', 200, -210],
      ['event', '등대의 불이 꺼진 밤', '그날 밤 배 한 척이 돌아오지 않았다.', -70, -110],
      ['clue', '젖은 일기장', '마지막 장만 찢겨 있다. 누가, 왜?', -300, 80],
      ['place', '폐쇄된 등대', '지하실 문은 안쪽에서 잠겨 있다.', 190, 90],
      ['idea', '반전?', '일기를 쓴 사람이 아버지가 아니라면', -50, 190],
    ].map(([kind, title, body, x, y]) => notes.make({ kind, title, body, x, y }));
    const strings = [[0, 2, '목격자', 'red'], [1, 2, '사건 담당', 'red'], [0, 3, '', 'red'], [2, 4, '현장', 'black'], [3, 5, '필체가 다르다', 'blue']]
      .map(([a, b, label, color]) => ({ id: state.newId(), from: rows[a].id, to: rows[b].id, label, color }));
    state.commit([...rows.map((n) => state.change('notes', n.id, n)), ...strings.map((l) => state.change('links', l.id, l))]);
    view.fit();
    App.toast('예시 보드예요', true);
  }

  /* ── 시작 ── */
  view.paintBoard();
  view.fit();
  App.pages.draw();
  storage.start(() => { state.emit(); view.fit(); });
}
