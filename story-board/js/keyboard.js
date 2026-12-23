/* keyboard.js — W A S D 키로 보드를 이동합니다.
 *
 * e.key(글자) 대신 e.code(키의 위치)를 봅니다.
 * 한글 상태에서 W를 누르면 글자는 'ㅈ'이지만, 위치는 그대로 'KeyW'이기 때문입니다.
 */
App.keyboard = (() => {
  const SPEED = 900; // 1초에 움직이는 픽셀
  const DIRECTIONS = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [1, 0], KeyD: [-1, 0] };
  const held = new Set(); // 지금 누르고 있는 키
  let lastTime = 0, running = false;

  // 글을 쓰는 중이거나 다른 화면이면 WASD는 이동이 아니라 글자여야 합니다
  const isTyping = () => App.pages.current() !== 'board' || Boolean(document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select'));

  // 화면이 새로 그려질 때마다(보통 1초에 60번) 조금씩 움직입니다
  function step(time) {
    if (!held.size || isTyping()) { held.clear(); running = false; return; }
    const seconds = Math.min(0.05, (time - lastTime) / 1000);
    lastTime = time;
    let dx = 0, dy = 0;
    for (const code of held) { dx += DIRECTIONS[code][0]; dy += DIRECTIONS[code][1]; }
    const length = Math.hypot(dx, dy) || 1; // 대각선이 더 빨라지지 않게 나눔
    if (dx || dy) App.view.pan((dx / length) * SPEED * seconds, (dy / length) * SPEED * seconds);
    requestAnimationFrame(step);
  }

  document.addEventListener('keydown', (e) => {
    if (!DIRECTIONS[e.code] || e.ctrlKey || e.metaKey || e.altKey || isTyping()) return;
    e.preventDefault();
    held.add(e.code);
    if (!running) { running = true; lastTime = performance.now(); requestAnimationFrame(step); }
  });
  document.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear()); // 창을 벗어나면 멈춤
})();
