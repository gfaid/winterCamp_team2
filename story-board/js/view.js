/* view.js — 보드를 보는 "카메라"입니다. 이동과 확대/축소를 맡습니다.
 *
 * 좌표가 두 가지라는 점이 핵심입니다.
 *  - 화면 좌표: 마우스가 있는 위치 (픽셀)
 *  - 보드 좌표: 메모가 꽂힌 위치 (확대해도 변하지 않음)
 *   화면 = 보드 × scale + (x, y)     보드 = (화면 - (x, y)) ÷ scale
 */
App.view = (() => {
  const board = App.$('board'), world = App.$('world');
  let x = 0, y = 0, scale = 1;

  function draw() {
    world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    App.actions?.draw(); // 확대가 바뀌면 메모의 버튼도 다시 맞춥니다
    // 보드의 결도 함께 움직여야 실제 판처럼 보입니다
    board.style.setProperty('--x', x + 'px');
    board.style.setProperty('--y', y + 'px');
  }

  // 위쪽 막대가 보드를 가리는 높이
  const headerRoom = () => document.querySelector('header').getBoundingClientRect().bottom - board.getBoundingClientRect().top;

  function toWorld(clientX, clientY) {
    const box = board.getBoundingClientRect();
    return { x: (clientX - box.left - x) / scale, y: (clientY - box.top - y) / scale };
  }

  function pan(dx, dy) { x += dx; y += dy; draw(); }

  // 마우스가 가리키는 지점은 그대로 두고 확대합니다
  function zoomAt(clientX, clientY, factor) {
    const point = toWorld(clientX, clientY);
    const box = board.getBoundingClientRect();
    scale = Math.min(2.5, Math.max(0.15, scale * factor));
    x = clientX - box.left - point.x * scale;
    y = clientY - box.top - point.y * scale;
    draw();
  }
  function screenCenter() {
    const box = board.getBoundingClientRect();
    return [box.left + (box.width - App.shelf.width()) / 2, box.top + box.height / 2];
  }
  const zoom = (factor) => zoomAt(...screenCenter(), factor);

  // 특정 메모를 화면 가운데로
  function centerOn(note) {
    if (scale < 0.6) scale = 0.9; // 너무 작으면 읽을 수 있게 키움
    x = (board.clientWidth - App.shelf.width()) / 2 - (note.x + App.notes.widthOf(note.id) / 2) * scale;
    y = board.clientHeight / 2 - (note.y + 90) * scale;
    draw();
  }

  // 글을 쓰기에 너무 작게 보이면 읽을 수 있는 크기로
  const makeReadable = (note) => { if (scale < 0.6) centerOn(note); };

  // 쓰고 있는 종이가 화면 밖이나 아래쪽 버튼에 가려지면 보이도록 옮깁니다
  function reveal(paper) {
    const p = paper.getBoundingClientRect(), b = board.getBoundingClientRect();
    const low = b.bottom - (isNarrow() ? 198 : 76); // 아래쪽 버튼 자리
    const right = b.right - App.shelf.width() - 12;
    let dx = 0, dy = 0;
    if (p.right > right) dx = right - p.right;
    const left = b.left + leftRoom() + 12;
    if (p.left + dx < left) dx = left - p.left;
    if (p.bottom > low) dy = low - p.bottom;
    // 종이가 화면보다 길 때는 지금 쓰는 아래쪽을 우선합니다
    const high = b.top + headerRoom() + 12;
    if (p.top + dy < high && p.height < low - high) dy = high - p.top;
    if (dx || dy) pan(dx, dy);
  }

  // 글을 쓰다 화면 끝에 닿으면 브라우저가 보드를 스크롤합니다. 그만큼을 카메라 이동으로 바꿉니다.
  board.addEventListener('scroll', () => {
    const { scrollLeft, scrollTop } = board;
    if (!scrollLeft && !scrollTop) return;
    board.scrollLeft = board.scrollTop = 0;
    pan(-scrollLeft, -scrollTop);
  });

  // 도구 모음 자리: 넓은 화면은 왼쪽, 좁은 화면은 아래쪽
  const isNarrow = () => window.innerWidth <= 700;
  const leftRoom = () => (isNarrow() ? 0 : 84);

  // 모든 메모와 도형이 보이도록 맞춤
  function fit() {
    const boxes = [...[...App.state.notes.keys()].map(App.notes.boxOf), ...[...App.state.shapes.keys()].map(App.shapes.boxOf)];
    if (!boxes.length) { scale = 1; x = board.clientWidth / 2; y = board.clientHeight / 2; return draw(); }
    const left = Math.min(...boxes.map((b) => b.x)), right = Math.max(...boxes.map((b) => b.x + b.w));
    const top = Math.min(...boxes.map((b) => b.y)), bottom = Math.max(...boxes.map((b) => b.y + b.h));
    const room = { w: board.clientWidth - App.shelf.width() - leftRoom() - 60, h: board.clientHeight - headerRoom() - (isNarrow() ? 232 : 110) }; // 위 막대와 아래 버튼 자리는 비움
    scale = Math.max(0.15, Math.min(1, room.w / (right - left), room.h / (bottom - top)));
    x = leftRoom() / 2 + (board.clientWidth - App.shelf.width() - (left + right) * scale) / 2;
    y = headerRoom() + 26 + (room.h - (bottom - top) * scale) / 2 - top * scale;
    draw();
  }

  // 보드 결: 옅은 실오라기 무늬 한 장을 만들어 천처럼 반복합니다
  function paintBoard() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 300;
    const pen = tile.getContext('2d');
    for (let i = 0; i < 900; i++) {
      const px = Math.random() * 300, py = Math.random() * 300, long = 4 + Math.random() * 10;
      pen.strokeStyle = i % 2 ? 'rgba(120,65,25,.07)' : 'rgba(255,245,225,.10)';
      pen.beginPath();
      pen.moveTo(px, py);
      if (i % 4 < 2) pen.lineTo(px + long, py + Math.random() * 2); // 가로 실
      else pen.lineTo(px + Math.random() * 2, py + long);           // 세로 실
      pen.stroke();
    }
    board.style.setProperty('--weave', `url(${tile.toDataURL()})`);
  }

  return { zoomNow: () => scale, toWorld, pan, zoomAt, zoom, centerOn, makeReadable, reveal, fit, headerRoom, paintBoard, screenCenter };
})();
