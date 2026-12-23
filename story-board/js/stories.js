/* stories.js — 보드에 있는 메모들을 이야기별로 나눕니다.
 *
 * 한 보드에 여러 소설을 적어도 섞이지 않게 하려고 만들었습니다. 다음 중 하나면 같은 이야기입니다.
 *   1) 선으로 이어져 있다  2) 같은 도형 안에 있다  3) 바로 옆에 붙어 있다(NEAR 이내)
 * 친구의 친구를 따라가듯 연결을 끝까지 따라가 한 덩어리를 찾습니다. (너비 우선 탐색, BFS)
 */
App.stories = (() => {
  const { state, shapes, notes } = App;
  const NEAR = 120; // 이만큼(보드 좌표) 안쪽으로 가까우면 붙어 있다고 봅니다

  // 두 상자 사이의 빈 거리. 겹쳐 있으면 0
  function gap(a, b) {
    const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
    const dy = Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h));
    return Math.hypot(dx, dy);
  }

  // 누가 누구와 바로 이어지는지 적은 표: id → 이웃 id들
  function neighbours() {
    const table = new Map([...state.notes.keys(), ...state.shapes.keys()].map((id) => [id, new Set()]));
    const join = (a, b) => { if (table.has(a) && table.has(b)) { table.get(a).add(b); table.get(b).add(a); } };
    for (const link of state.links.values()) join(link.from, link.to);
    for (const id of state.shapes.keys()) {
      const inside = shapes.membersOf(id);
      [...inside.notes, ...inside.shapes].forEach((other) => join(id, other));
    }
    // 보드 화면이 가려져 있으면 크기가 0으로 나오므로 최소 크기를 정해 둡니다
    const boxes = [...state.notes.keys()].map((id) => {
      const box = notes.boxOf(id);
      return { id, x: box.x, y: box.y, w: Math.max(box.w, 180), h: Math.max(box.h, 60) };
    });
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => { if (gap(a, b) <= NEAR) join(a.id, b.id); }));
    return table;
  }

  // start에서 가까운 순서대로 이어진 것을 모두 모읍니다
  function walk(start, table) {
    const found = new Set([start]);
    for (const id of found) for (const next of table.get(id) || []) found.add(next); // Set은 도는 중에 더해도 끝까지 돕니다
    return [...found];
  }

  function makeStory(ids) {
    const labels = ids.map((id) => state.shapes.get(id)?.label).filter(Boolean);
    const noteIds = ids.filter((id) => state.notes.has(id));
    // 대표 이름: 도형 이름, 없으면 선이 가장 많이 달린 메모
    const hub = noteIds.reduce((best, id) => (state.linksOf(id).length > state.linksOf(best).length ? id : best), noteIds[0]);
    return { ids, notes: noteIds, name: labels.slice(0, 2).join(', ') || (hub ? notes.nameOf(state.notes.get(hub)) : '') };
  }

  // 모든 이야기. 메모가 많은 것부터
  function all() {
    const table = neighbours(), seen = new Set(), result = [];
    for (const id of table.keys()) {
      if (seen.has(id)) continue;
      const ids = walk(id, table);
      ids.forEach((one) => seen.add(one));
      result.push(makeStory(ids));
    }
    return result.filter((story) => story.notes.length).sort((a, b) => b.notes.length - a.notes.length);
  }
  // id가 들어 있는 이야기. id와 가까운 것부터 담깁니다
  const of = (id) => makeStory(walk(id, neighbours()));

  return { all, of };
})();
