/* draft.js — 시나리오 화면입니다. 챕터를 하나 골라 메모를 보면서 본문을 씁니다. */
App.draft = (() => {
  const { $, state, chapters } = App;
  const title = $('draft-title'), summary = $('draft-summary'), body = $('draft-body');
  let shownId = null; // 지금 화면에 보이는 챕터

  // 챕터 고르기 버튼. 글자가 그대로면 다시 만들지 않습니다.
  // (누르는 순간 버튼이 새것으로 바뀌면 클릭이 사라져 버려요)
  let tabsKey = '';
  function drawTabs(chapter) {
    const all = chapters.sorted();
    const key = JSON.stringify([chapter?.id, all.map((c) => [c.id, chapters.nameOf(c)])]);
    if (key === tabsKey) return;
    tabsKey = key;
    $('draft-tabs').replaceChildren(...all.map((c) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = chapters.nameOf(c);
      button.setAttribute('aria-pressed', c.id === chapter?.id);
      button.onclick = () => { chapters.stopEdit(); chapters.select(c.id); };
      return button;
    }));
  }

  function draw() {
    if (App.pages.current() !== 'draft') return;
    const chapter = chapters.selected();
    $('draft-empty').hidden = Boolean(chapter) || !App.storage.isReady();
    $('draft-paper').hidden = !chapter;

    drawTabs(chapter);
    if (!chapter) { shownId = null; return; }

    if (shownId !== chapter.id) { // 다른 챕터로 바뀌면 쓰던 칸도 새 내용으로
      shownId = chapter.id;
      document.activeElement?.blur?.();
    }
    chapters.setValue(title, chapter.title || '');
    chapters.setValue(summary, chapter.summary || '');
    chapters.setValue(body, chapter.draft || '');
    chapters.drawNotes($('draft-notes'), chapter);
    const letters = (chapter.draft || '').length, solid = (chapter.draft || '').replace(/\s/g, '').length;
    $('draft-count').textContent = `공백 포함 ${letters.toLocaleString()}자, 공백 제외 ${solid.toLocaleString()}자`;
  }
  state.onChange(draw);
  App.pages.onShow(() => { draw(); [summary, body].forEach(App.pages.grow); });

  title.oninput = () => chapters.edit(shownId, { title: title.value });
  summary.oninput = () => { chapters.edit(shownId, { summary: summary.value }); App.pages.grow(summary); };
  body.oninput = () => { chapters.edit(shownId, { draft: body.value }); App.pages.grow(body); };
  for (const field of [title, summary, body]) field.onblur = chapters.stopEdit;

  // 메모의 글을 본문의 커서 자리에 넣습니다
  function insert(noteId) {
    const note = state.notes.get(noteId);
    if (!note || !shownId) return;
    const text = [note.title, note.body].filter(Boolean).join('\n');
    if (!text) return App.toast('이 메모에는 글이 없어요');
    const isWriting = document.activeElement === body;
    body.setRangeText(text, body.selectionStart, body.selectionEnd, 'end');
    chapters.edit(shownId, { draft: body.value });
    if (!isWriting) chapters.stopEdit(); // 쓰던 중이 아니면 되돌리기 한 칸으로 바로 기록
    App.pages.grow(body);
    App.toast('본문에 넣었어요', !isWriting);
  }
  $('draft').addEventListener('drop', () => {
    if (App.shelf.dragged() && shownId) chapters.attach(shownId, App.shelf.dragged());
  });

  $('draft-new').onclick = $('draft-empty-new').onclick = () => { chapters.create(); title.focus(); };
  $('draft-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(body.value); App.toast('본문을 복사했어요'); }
    catch { body.focus(); body.select(); App.toast('본문을 선택했어요. Ctrl+C로 복사하세요'); }
  };

  return { insert };
})();
