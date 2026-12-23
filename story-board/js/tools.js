/* tools.js — 보드 왼쪽의 도구 모음입니다. (선택, 여러 개 고르기, 도형 그리기, 화살표) */
App.tools = (() => {
  // 단추 그림은 SVG로 직접 그립니다
  const ICONS = {
    select: '<path d="M5 3l13 10-6 1-3 6z"/>',
    pick: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    box: '<rect x="3" y="5" width="18" height="14" rx="4"/>',
    oval: '<ellipse cx="12" cy="12" rx="9.5" ry="7"/>',
    diamond: '<path d="M12 3l9 9-9 9-9-9z"/>',
    arrow: '<path d="M4 19L19 5M10 5h9v9"/>',
  };
  const NAMES = { select: '선택', pick: '여러 개', ...App.SHAPES, arrow: '화살표' };
  const HINTS = { pick: '묶을 메모를 하나씩 누르거나, 빈 곳에서 끌어 감싸 주세요', arrow: '시작할 메모나 도형에서 끝낼 곳까지 끌어 주세요' };
  let now = 'select';

  for (const [name, text] of Object.entries(NAMES)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.tool = name;
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`; // 우리가 쓴 고정 글자라 안전합니다
    button.append(text);
    button.onclick = () => use(name);
    App.$('tools').append(button);
  }

  function use(name) {
    App.links.setFrom(null);
    App.select?.clear(); // 도구를 바꾸면 고르던 것은 풀기
    now = name;
    for (const button of App.$('tools').children) button.setAttribute('aria-pressed', button.dataset.tool === name);
    App.$('board').classList.toggle('drawing', name !== 'select');
    if (name !== 'select') App.toast(HINTS[name] || '묶고 싶은 메모들을 감싸도록 끌어 주세요');
  }
  use('select');
  return { use, current: () => now };
})();
