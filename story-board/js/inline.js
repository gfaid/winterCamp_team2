/* inline.js — 보드 위에 바로 글을 쓰고, 메모 종이의 글도 바로 고칩니다.
 *
 * 메모의 [수정] 버튼을 누르면 종이 안의 글자가 입력칸으로 바뀌고,
 * 바깥을 누르거나 Esc를 누르면 다시 글자로 돌아갑니다.
 * 저장과 되돌리기 기록은 editor.js의 makeSession을 함께 씁니다.
 */
App.inline = (() => {
  const { state, notes } = App;
  const session = App.editor.makeSession('notes');
  let paper = null, title = null, body = null; // 지금 쓰고 있는 종이와 입력칸

  let tagWindow = null; // 열려 있는 태그 창

  function field(tag, className, value, label) {
    const el = document.createElement(tag);
    Object.assign(el, { className, value, placeholder: label });
    el.setAttribute('aria-label', label);
    return el;
  }
  // 글이 늘어나면 입력칸도 함께 길어집니다
  function grow() {
    for (const el of [title, body]) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
    App.shapes.follow([session.id]); // 종이가 길어지면 그룹 테두리도 함께
    App.view.reveal(paper);
  }

  function start(id, focusOn = 'body', isNew = false, extra = []) {
    if (session.id) end();
    const note = state.notes.get(id);
    if (!note) return;
    App.view.makeReadable(note);
    session.begin(id, isNew, extra);
    paper = notes.paperOf(id);
    paper.removeAttribute('role');
    paper.classList.add('editing');

    title = field('textarea', 'write write-title', note.title, '제목');
    body = field('textarea', 'write', note.body, note.kind === 'text' ? '여기에 글을 쓰세요' : '내용');
    title.rows = body.rows = 1;
    const kind = field('select', 'write', '', '메모 종류');
    for (const [value, text] of Object.entries(App.KINDS)) kind.add(new Option(text, value));
    kind.value = App.KINDS[note.kind] ? note.kind : 'idea';
    const more = field('button', 'write', '', '사진 붙이기와 자세히 보기');
    more.type = 'button';
    more.textContent = '사진·더보기';
    const tools = document.createElement('div');
    tools.className = 'write-tools';
    const trash = field('button', 'write write-delete', '', '메모 삭제');
    trash.type = 'button';
    trash.textContent = '삭제';
    const keep = field('button', 'write', '', '사이드바에 담거나 빼기');
    keep.type = 'button';
    keep.textContent = note.shelf ? '빼기' : '담기';
    const ask = field('button', 'write', '', '이 메모로 질문 받기');
    ask.type = 'button';
    ask.textContent = '질문';
    ask.onmousedown = (e) => e.preventDefault();
    ask.onclick = () => { end(); if (state.notes.has(id)) App.ask.openFor(id); };
    tools.append(kind, more, keep, ask, trash);

    title.oninput = body.oninput = () => { session.update({ title: title.value.replace(/\n/g, ' '), body: body.value }); grow(); };
    // 글에는 제목 칸이 필요 없으니 숨깁니다 (메모에서 바꿔서 제목이 있을 때는 보여 줌)
    const showTitle = () => { title.hidden = kind.value === 'text' && !title.value; };
    showTitle();
    // 태그 칸은 인물일 때만 보입니다
    const tagRow = document.createElement('div');
    const showTags = () => {
      const now = state.notes.get(id), row = App.tags.makeRow(now) || document.createElement('div');
      row.className = 'tags';
      tagButton.textContent = tagWindow ? '태그 닫기' : '+ 태그';
      row.append(tagButton);
      tagRow.replaceChildren(row);
      tagRow.hidden = now.kind !== 'person';
    };
    const tagButton = field('button', 'write tag-open', '', '태그 달기');
    tagButton.type = 'button';
    tagButton.onmousedown = (e) => e.preventDefault();
    tagButton.onclick = () => {
      if (tagWindow) return finishTags();
      const change = (tags) => { session.update({ tags }); showTags(); grow(); };
      tagWindow = App.tags.openWindow(paper, state.notes.get(id).tags || [], change, finishTags);
      tagWindow.focus();
      showTags();
    };
    showTags();
    kind.onchange = () => { closeTags(); session.update({ kind: kind.value }); showTitle(); showTags(); grow(); };
    more.onmousedown = (e) => e.preventDefault(); // 누르는 순간 쓰기가 끝나지 않도록
    more.onclick = openDetail;
    trash.onmousedown = (e) => e.preventDefault();
    trash.onclick = removeCurrent;
    keep.onmousedown = (e) => e.preventDefault();
    keep.onclick = () => { end(); App.shelf.toggle(id); };
    // 제목에서 Enter → 내용으로. isComposing은 한글 조합 중이라는 뜻입니다.
    title.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); body.focus(); } };
    paper.onkeydown = (e) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      const last = paper;
      end();
      last.focus({ preventScroll: true });
    };

    const photo = note.photo ? [notes.makeImage(note.photo)] : [];
    paper.replaceChildren(...photo, title, body, tagRow, tools);
    grow();
    const target = focusOn === 'title' ? title : body;
    target.focus({ preventScroll: true });
    target.setSelectionRange(target.value.length, target.value.length); // 커서를 글 끝으로
    // 초점이 종이 밖으로 나가면 쓰기를 끝냅니다 (다른 창으로 잠깐 간 것은 제외)
    // 반드시 입력칸을 다 넣은 뒤에 등록해야 합니다. 방금 누른 [수정] 버튼이 사라질 때도
    // focusout이 생겨서, 먼저 등록하면 시작하자마자 쓰기가 끝나 버립니다.
    paper.addEventListener('focusout', leave);
  }

  // 태그 창을 닫습니다. 적다 만 태그도 이때 저장됩니다
  function closeTags() {
    if (!tagWindow) return;
    const last = tagWindow;
    tagWindow = null;
    last.close();
    const button = paper.querySelector('.tag-open');
    if (button) button.textContent = '+ 태그';
  }
  function finishTags() { body.focus({ preventScroll: true }); closeTags(); } // 쓰던 자리로 돌아가기

  function leave(e) {
    if (!session.id || paper.contains(e.relatedTarget) || !document.hasFocus()) return;
    end();
  }

  // 입력칸을 치우고 평소 모습으로 되돌립니다
  function cleanUp(id) {
    paper.onkeydown = null;
    paper.classList.remove('editing');
    paper.setAttribute('role', 'button');
    paper = title = body = null;
    notes.refresh(id);
  }
  function isBlank() {
    const note = state.notes.get(session.id);
    return !note || (!note.title.trim() && !note.body.trim() && !note.photo && !App.tags.of(note).length);
  }
  // 종이의 여백을 눌러 초점이 빠졌을 때, 쓰던 칸으로 돌려놓기
  const resume = () => { if (!document.activeElement.closest('.write, .write-tools, .tag-window')) body.focus({ preventScroll: true }); };

  function end() {
    const { id } = session;
    if (!id) return;
    // 먼저 끊기: 입력칸을 치울 때도 focusout이 생겨서 end가 두 번 불릴 수 있어요
    paper.removeEventListener('focusout', leave);
    closeTags();
    if (session.isNew && isBlank()) session.cancel(); // 아무것도 안 쓴 새 메모는 치웁니다
    else {
      const emptied = isBlank() && state.notes.get(id)?.kind === 'text';
      session.end();
      cleanUp(id);
      if (emptied) notes.remove(id); // 다 지운 글은 보이지 않으니 함께 치웁니다
      return;
    }
    cleanUp(id);
  }

  // 쓰고 있던 메모를 삭제합니다. 빈 메모는 end()가 이미 치웠을 수 있어 한 번 확인합니다.
  function removeCurrent() {
    const { id } = session;
    end();
    if (state.notes.has(id)) notes.remove(id);
  }

  // 큰 편집 창으로 넘어가기 (사진, 연결된 메모, 삭제)
  function openDetail() {
    const { id } = session;
    closeTags();
    if (session.isNew && isBlank()) {
      paper.removeEventListener('focusout', leave);
      const extra = session.handOver();
      cleanUp(id);
      App.editor.openNote(id, true, extra);
    } else { end(); App.editor.openNote(id); }
  }

  // 새 메모를 만들고 바로 쓰기 시작합니다. linkFrom이 있으면 그 메모와 실로 잇습니다.
  function newNote(position, linkFrom, arrow) {
    end();
    const note = notes.make({ kind: App.$('quick-kind').value, ...position });
    state.put('notes', note.id, note);
    const extra = [];
    if (linkFrom) {
      const link = App.links.make(linkFrom, note.id, arrow);
      extra.push(state.change('links', link.id, link));
      state.put('links', link.id, link);
    }
    state.emit();
    start(note.id, note.kind === 'text' ? 'body' : 'title', true, extra);
    return note;
  }

  function setPhoto(photo) {
    session.update({ photo });
    paper.querySelector('img')?.remove();
    paper.prepend(notes.makeImage(photo));
  }

  return { start, end, newNote, setPhoto, resume, current: () => session.id, isEditing: (id) => session.id === id && Boolean(id) };
})();
