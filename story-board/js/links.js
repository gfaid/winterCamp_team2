/* links.js — 메모와 도형을 잇는 실과 화살표를 그리고, 새로 잇습니다.
 *
 * link.arrow 값: 'none'(실) / 'to'(화살표) / 'back'(반대로) / 'both'(양쪽)
 * 실은 압정에서 압정으로, 화살표는 테두리에서 테두리로 이어집니다.
 */
App.links = (() => {
  const svg = App.$('strings'), pins = App.$('pins');
  const elements = new Map(); // 연결 id → 화면에 만든 요소들
  let from = null;            // "이을 메모를 누르세요" 상태일 때 시작한 것의 id
  let fromArrow = 'none';     // 그때 이을 모양
  let preview = null;         // 끌고 있는 동안 보이는 임시 선

  const isArrow = (link) => Boolean(App.ARROWS[link.arrow]) && link.arrow !== 'none';
  const exists = (id) => App.state.notes.has(id) || App.state.shapes.has(id);
  const boxOf = (id) => App.notes.boxOf(id) || App.shapes.boxOf(id);
  const centerOf = (box) => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

  function makeGroup() {
    const NS = 'http://www.w3.org/2000/svg';
    const group = document.createElementNS(NS, 'g');
    // 그림자 / 선 / 털실의 꼬임 무늬 / 화살촉 / 누르기 쉽게 만든 투명하고 굵은 선
    const paths = {};
    for (const name of ['shadow', 'thread', 'twist', 'head', 'hit']) {
      paths[name] = document.createElementNS(NS, 'path');
      paths[name].setAttribute('class', name);
      group.append(paths[name]);
    }
    svg.append(group);
    return { group, paths };
  }

  /* ── 선이 닿는 자리 계산 ── */
  // 상자 가운데에서 target 쪽으로 나갈 때 테두리와 만나는 점 (gap만큼 띄움)
  function edge(box, target, gap = 7) {
    const c = centerOf(box), dx = target.x - c.x, dy = target.y - c.y;
    const length = Math.hypot(dx, dy);
    if (!length) return c;
    const w = box.w / 2, h = box.h / 2;
    let t; // 가운데에서 테두리까지의 비율 (0 ~ 1)
    if (box.shape === 'oval') t = 1 / Math.hypot(dx / w, dy / h);
    else if (box.shape === 'diamond') t = 1 / (Math.abs(dx) / w + Math.abs(dy) / h);
    else t = Math.min(dx ? w / Math.abs(dx) : Infinity, dy ? h / Math.abs(dy) : Infinity);
    t += gap / length;
    return { x: c.x + dx * t, y: c.y + dy * t };
  }

  // 두 점 사이의 곡선 (2차 베지에 곡선). 실은 살짝 처지고 화살표는 곧습니다.
  function curve(a, b, straight) {
    const sag = straight ? 0 : Math.min(36, Math.hypot(b.x - a.x, b.y - a.y) * 0.07);
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag };
    return { d: `M${a.x} ${a.y} Q${middle.x} ${middle.y + sag} ${b.x} ${b.y}`, middle };
  }
  // 끝점 tip에 세모난 화살촉 그리기
  function headPath(start, tip) {
    const angle = Math.atan2(tip.y - start.y, tip.x - start.x);
    const wing = (turn) => `${tip.x - 17 * Math.cos(angle + turn)} ${tip.y - 17 * Math.sin(angle + turn)}`;
    return `M${tip.x} ${tip.y} L${wing(0.45)} L${wing(-0.45)} Z `;
  }

  function setPaths(paths, a, b, arrow) {
    const { d, middle } = curve(a, b, arrow !== 'none');
    for (const name of ['shadow', 'thread', 'hit']) paths[name].setAttribute('d', d);
    paths.twist.setAttribute('d', arrow === 'none' ? d : '');
    let head = '';
    if (arrow === 'to' || arrow === 'both') head += headPath(a, b);
    if (arrow === 'back' || arrow === 'both') head += headPath(b, a);
    paths.head.setAttribute('d', head);
    return middle;
  }

  function place(link) {
    const el = elements.get(link.id), A = boxOf(link.from), B = boxOf(link.to);
    if (!el || !A || !B) return;
    const pinA = !isArrow(link) && App.notes.pinOf(link.from), pinB = !isArrow(link) && App.notes.pinOf(link.to);
    const a = pinA || edge(A, pinB || centerOf(B)), b = pinB || edge(B, pinA || centerOf(A));
    const middle = setPaths(el.paths, a, b, isArrow(link) ? link.arrow : 'none');
    el.tag.style.left = middle.x + 'px';
    el.tag.style.top = middle.y + 'px';
  }

  function draw() {
    const { links } = App.state;
    for (const [id, el] of elements) { // 없어진 연결 지우기
      const link = links.get(id);
      if (link && exists(link.from) && exists(link.to)) continue;
      el.group.remove(); el.tag.remove(); elements.delete(id);
    }
    for (const link of links.values()) {
      if (!exists(link.from) || !exists(link.to)) continue;
      let el = elements.get(link.id);
      if (!el) {
        el = makeGroup();
        el.tag = document.createElement('button');
        el.tag.type = 'button';
        el.group.dataset.link = el.tag.dataset.link = link.id;
        pins.append(el.tag);
        elements.set(link.id, el);
      }
      const color = App.COLORS[link.color] ? link.color : 'red';
      el.group.setAttribute('class', color);
      el.tag.className = 'tag ' + color;
      el.tag.textContent = link.label || '';
      el.tag.hidden = !link.label;
      place(link);
    }
  }

  // 끌고 있는 메모나 도형에 달린 선만 다시 그립니다
  const follow = (id) => App.state.linksOf(id).forEach(place);

  /* ── 새로 잇기 ── */
  const make = (a, b, arrow = 'none') => ({ id: App.state.newId(), from: a, to: b, label: '', color: arrow === 'none' ? 'red' : 'black', arrow });
  function connect(a, b, arrow = 'none') {
    if (a === b) return;
    const same = App.state.linksOf(a).find((l) => l.from === b || l.to === b);
    if (same) return App.editor.openLink(same.id); // 이미 이어져 있으면 그 연결을 열기
    const link = make(a, b, arrow);
    App.state.commit([App.state.change('links', link.id, link)]);
    App.toast('이었어요. 선을 누르면 관계를 적고 모양을 바꿀 수 있어요');
  }

  function setFrom(id, arrow = 'none') {
    from = id;
    fromArrow = arrow;
    App.$('connect-hint').hidden = !id;
    if (id) App.$('toast').hidden = true;
    document.querySelectorAll('.pin').forEach((p) => p.classList.toggle('from', p.dataset.pin === id));
    if (!id) hidePreview();
  }

  function showPreview(id, point, arrow = fromArrow) {
    const box = boxOf(id);
    if (!box) return;
    if (!preview) {
      preview = makeGroup();
      preview.group.setAttribute('class', arrow === 'none' ? 'red' : 'black');
      preview.group.style.opacity = .7;
      preview.paths.hit.style.pointerEvents = 'none'; // 임시 선은 누를 수 없게
    }
    setPaths(preview.paths, (arrow === 'none' && App.notes.pinOf(id)) || edge(box, point), point, arrow);
  }
  function hidePreview() { preview?.group.remove(); preview = null; }

  return { draw, follow, make, connect, setFrom, getFrom: () => from, getArrow: () => fromArrow, showPreview, hidePreview };
})();
