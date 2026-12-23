/* tags.js — 인물 메모에 다는 태그입니다. (주인공, 용의자 같은 짧은 이름표)
 *
 * 태그는 메모 안에 글자 목록으로 저장합니다: note.tags = ['주인공', '목격자']
 * 종류를 인물이 아닌 것으로 바꾸면 태그는 숨을 뿐이고, 다시 인물로 바꾸면 돌아옵니다.
 */
App.tags = (() => {
  const { state } = App;
  const STARTERS = ['주인공', '조력자', '용의자', '목격자', '피해자']; // 아직 만든 태그가 적을 때 보여 줄 예시
  const MAX = 12; // 한 사람에게 달 수 있는 개수

  // 이 메모에 보여 줄 태그. 인물이 아니면 빈 목록
  const of = (note) => (note?.kind === 'person' && Array.isArray(note.tags) ? note.tags : []);
  // 앞의 #과 양쪽 빈칸을 떼고 20자로 자릅니다
  const clean = (text) => text.trim().replace(/^#+/, '').trim().slice(0, 20);

  // 보드에서 쓰인 태그와 횟수. 많이 쓴 것부터 [['주인공', 2], ...]
  function count(notes = [...state.notes.values()]) {
    const table = new Map();
    for (const note of notes) for (const tag of of(note)) table.set(tag, (table.get(tag) || 0) + 1);
    return [...table].sort((a, b) => b[1] - a[1]);
  }

  // 메모나 카드에 보여 줄 태그 줄. 태그가 없으면 null
  function makeRow(note) {
    if (!of(note).length) return null;
    const row = document.createElement('div');
    row.className = 'tags';
    row.append(...of(note).map((tag) => {
      const chip = document.createElement('span');
      chip.textContent = tag;
      return chip;
    }));
    return row;
  }

  /* 태그 입력칸. 보드 위에서 쓸 때와 큰 편집 창에서 함께 씁니다.
   * first: 처음 태그들, onChange: 바뀔 때마다 새 목록을 받는 함수, limit: 추천을 몇 개 보일지 */
  function makeField(first, onChange, limit = 5) {
    let tags = [...first];
    const box = document.createElement('div'), chips = document.createElement('div'), hints = document.createElement('div');
    const input = document.createElement('input');
    box.className = 'write tag-field'; // write: gestures.js가 "쓰는 중인 곳"으로 알아봅니다
    chips.className = 'tags';
    hints.className = 'tags tag-hints';
    Object.assign(input, { placeholder: '태그 쓰고 Enter', maxLength: 30, autocomplete: 'off', enterKeyHint: 'done' });
    input.setAttribute('aria-label', '태그 추가');
    box.append(chips, input, hints);
    // 누른 버튼은 곧바로 사라지므로, 보드가 빈 곳을 누른 것으로 착각하지 않게 여기서 멈춥니다
    box.onclick = (e) => e.stopPropagation();

    function makeButton(text, label, run) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.setAttribute('aria-label', label);
      button.onmousedown = (e) => e.preventDefault(); // 쓰던 칸의 커서를 지킵니다
      button.onclick = () => {
        if (box.contains(document.activeElement)) input.focus(); // 누른 버튼이 사라지기 전에 초점을 옮겨 둡니다
        run();
      };
      return button;
    }
    function draw() {
      chips.replaceChildren(...tags.map((tag) => makeButton(`${tag} ×`, `${tag} 태그 떼기`, () => set(tags.filter((t) => t !== tag)))));
      const typed = clean(input.value);
      const names = [...new Set([...count().map(([tag]) => tag), ...STARTERS])];
      const shown = names.filter((tag) => !tags.includes(tag) && tag.includes(typed)).slice(0, limit);
      hints.replaceChildren(...shown.map((tag) => makeButton(`+ ${tag}`, `${tag} 태그 달기`, () => { input.value = ''; add(tag); })));
    }
    function set(next) { tags = next; onChange(tags); draw(); }
    function add(text) {
      const fresh = text.split(',').map(clean).filter((tag) => tag && !tags.includes(tag));
      if (fresh.length) set([...new Set([...tags, ...fresh])].slice(0, MAX));
      else draw();
    }
    // 적어 두고 Enter를 누르지 않은 글자도 태그로 답니다
    function flush() {
      const text = input.value;
      input.value = '';
      if (clean(text)) add(text);
    }
    input.oninput = draw;
    input.onkeydown = (e) => {
      if (e.isComposing) return; // 한글 조합 중
      if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); flush(); draw(); }
      else if (e.key === 'Backspace' && !input.value && tags.length) set(tags.slice(0, -1)); // 빈칸에서 지우면 마지막 태그 떼기
    };
    draw();
    return { box, flush, focus: () => input.focus({ preventScroll: true }) };
  }

  /* 메모 옆에 뜨는 반투명한 태그 창.
   * 창을 메모 종이의 자식으로 넣습니다. 그래서 자리를 계산하지 않아도 늘 메모에 붙어 있고,
   * 보드를 움직이거나 확대해도, 휴대폰 자판이 올라와도 함께 움직입니다.
   * paper: 창을 붙일 메모 종이, first/onChange: makeField와 같음, onDone: 완료나 Esc를 눌렀을 때 */
  function openWindow(paper, first, onChange, onDone) {
    const box = document.createElement('div'), done = document.createElement('button');
    const world = App.$('world');
    const field = makeField(first, (tags) => { onChange(tags); if (box.isConnected) App.view.reveal(box); }, 6);
    box.className = `write tag-window ${sideFor(paper)}`; // write: gestures.js가 "쓰는 중인 곳"으로 알아봅니다
    box.tabIndex = -1; // 창의 빈 곳을 눌러도 쓰기가 끝나지 않게 초점을 받습니다
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', '태그 달기');
    done.type = 'button';
    done.className = 'tag-done';
    done.textContent = '완료';
    // 누르는 순간 초점이 옮겨 가면 자판이 내려가며 버튼이 움직여 누르기가 빗나갈 수 있어서 막아 둡니다
    done.onmousedown = (e) => e.preventDefault();
    done.ontouchend = (e) => { e.preventDefault(); onDone(); }; // 손가락은 떼는 순간 바로 닫기
    done.onclick = onDone;
    box.onclick = (e) => e.stopPropagation(); // 창 안을 누른 것이 보드까지 전해지지 않게
    box.onkeydown = (e) => { if (e.key === 'Escape' && !e.isComposing) { e.stopPropagation(); onDone(); } };
    box.append(field.box, done);
    paper.append(box);
    world.classList.add('tagging'); // 창이 실과 압정에 가려지지 않게 메모 층을 위로 올립니다
    App.view.reveal(box);

    function close() {
      world.classList.remove('tagging');
      field.flush();
      box.remove();
    }
    return { close, focus: field.focus };
  }
  // 창을 붙일 쪽: 오른쪽, 자리가 없으면 왼쪽, 좁은 화면이면 메모 위에 겹치기
  function sideFor(paper) {
    if (window.innerWidth <= 700) return 'over';
    const p = paper.getBoundingClientRect(), need = 280 * (p.width / paper.offsetWidth); // 보드 확대 비율을 곱한 너비
    if (p.right + need < window.innerWidth - App.shelf.width()) return 'right';
    return p.left - need > 90 ? 'left' : 'right'; // 둘 다 좁으면 오른쪽에 두고 보드를 움직여 보여 줍니다
  }

  return { of, count, makeRow, makeField, openWindow };
})();
