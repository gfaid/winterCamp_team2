/* state.js — 보드의 "데이터"를 관리합니다.
 *
 * 화면(HTML)이 아니라 데이터가 진짜 원본입니다.
 * 데이터를 바꾸면 → 화면을 그리는 함수들에게 알려 주고 → 저장합니다.
 *
 * 메모 하나: { id, kind, title, body, photo, x, y, z, shelf, tags }   (shelf: 사이드바에 담은 시각, tags: 인물의 태그들)
 * kind가 'text'이면 종이 없이 보드에 바로 쓴 글입니다. 나머지는 메모와 똑같이 다룹니다.
 * 실 하나:   { id, from, to, label, color, arrow }   (from, to는 메모나 도형의 id)
 * 도형 하나: { id, shape, x, y, w, h, label, color, members }   (members: 그룹에 든 메모 id들)
 * 챕터 하나: { id, order, title, summary, draft, notes, act }   (act: 기승전결 중 어느 칸인지)
 */
window.App = {}; // 모든 파일이 함께 쓰는 상자

App.KINDS = { idea: '아이디어', person: '인물', event: '사건', place: '장소', clue: '단서', text: '글' };
App.COLORS = { red: '빨강', blue: '파랑', black: '갈색' };
App.ARROWS = { none: '실', to: '화살표', back: '반대로', both: '양쪽' };
App.SHAPES = { box: '네모', oval: '동그라미', diamond: '마름모' };
App.FILLS = { sun: '노랑', rose: '분홍', leaf: '연두', sky: '하늘', milk: '흰색' };
App.ACTS = { // 기승전결. 여기 적힌 순서가 챕터 순서가 됩니다
  gi: { name: '기', ask: '누가, 어떤 상황에 있나요?' },
  seung: { name: '승', ask: '무엇이 일을 점점 키우나요?' },
  jeon: { name: '전', ask: '무엇이 이야기를 뒤집나요?' },
  gyeol: { name: '결', ask: '끝나고 무엇이 달라졌나요?' },
};
App.$ = (id) => document.getElementById(id); // 자주 쓰는 긴 이름을 짧게

App.state = (() => {
  // Map은 id로 값을 바로 찾을 수 있는 자료구조입니다.
  const tables = { notes: new Map(), links: new Map(), chapters: new Map(), shapes: new Map() };
  const listeners = [];
  const undoStack = []; // 되돌리기용 기록 (스택: 마지막에 넣은 것을 먼저 꺼냄)
  const redoStack = [];

  const emit = () => listeners.forEach((draw) => draw());
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // 값 하나를 넣습니다. value가 null이면 삭제입니다.
  function put(table, id, value) {
    if (value) tables[table].set(id, value);
    else tables[table].delete(id);
  }

  // "무엇이 어떻게 바뀌는지"를 기록 한 줄로 만듭니다.
  const change = (table, id, after) => ({ table, id, before: tables[table].get(id) || null, after });

  // 여러 변경을 한 번에 적용합니다. side: 'after'면 앞으로, 'before'면 되돌리기
  function apply(changes, side) {
    for (const c of changes) {
      put(c.table, c.id, c[side]);
      App.storage.save(c.table, c.id, c[side]);
    }
    emit();
  }

  function remember(changes) {
    undoStack.push(changes);
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0; // 새 작업을 하면 "다시"는 사라집니다
    emit();
  }

  // 사용자가 한 일 = 적용 + 기록
  function commit(changes) {
    apply(changes, 'after');
    remember(changes);
  }

  function move(fromStack, toStack, side) {
    const changes = fromStack.pop();
    if (!changes) return;
    toStack.push(changes);
    apply(changes, side);
  }

  // 저장소에서 온 목록으로 맞춥니다. 아직 저장 중인 항목은 내 것을 지킵니다.
  function receive(table, rows) {
    const map = tables[table];
    const incoming = new Map(rows.map((row) => [row.id, row]));
    for (const id of [...map.keys()]) {
      if (!incoming.has(id) && !App.storage.isSaving(table, id)) map.delete(id);
    }
    for (const [id, row] of incoming) {
      if (!App.storage.isSaving(table, id)) map.set(id, row);
    }
    emit();
  }

  const linksOf = (noteId) => [...tables.links.values()].filter((l) => l.from === noteId || l.to === noteId);

  return {
    notes: tables.notes, links: tables.links, chapters: tables.chapters, shapes: tables.shapes,
    newId, put, change, commit, remember, receive, emit, linksOf,
    onChange: (draw) => listeners.push(draw),
    undo: () => move(undoStack, redoStack, 'before'),
    redo: () => move(redoStack, undoStack, 'after'),
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    topZ: () => Math.max(0, ...[...tables.notes.values()].map((n) => n.z || 0)) + 1,
  };
})();
