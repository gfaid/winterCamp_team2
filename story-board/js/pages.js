/* pages.js — 보드, 챕터 정리, 시나리오 화면을 오갑니다.
 *
 * 보드는 늘 맨 아래에 있고, 다른 화면은 그 위를 덮는 방식입니다.
 * 주소 끝의 #chapters 같은 표시를 바꿔서, 새로고침해도 보던 화면이 열립니다.
 */
App.pages = (() => {
  const NAMES = { board: '보드', chapters: '챕터 정리', draft: '시나리오' };
  const listeners = [];
  let now = 'board';

  for (const [name, text] of Object.entries(NAMES)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.page = name;
    button.textContent = text;
    button.onclick = () => show(name);
    App.$('page-tabs').append(button);
  }

  function show(name) {
    if (location.hash.slice(1) !== name) location.hash = name; // 아래 hashchange가 이어서 처리
    else draw();
  }
  function draw() {
    const wanted = location.hash.slice(1);
    now = NAMES[wanted] ? wanted : 'board';
    App.$('chapters').hidden = now !== 'chapters';
    App.$('draft').hidden = now !== 'draft';
    document.body.dataset.page = now;
    for (const button of App.$('page-tabs').children) button.setAttribute('aria-current', button.dataset.page === now ? 'page' : 'false');
    listeners.forEach((run) => run(now));
    App.state.emit();
  }
  window.addEventListener('hashchange', draw);

  // 위쪽 막대의 높이를 CSS에 알려 주어, 다른 화면이 그 아래에서 시작하게 합니다
  const header = document.querySelector('header');
  const headerWatcher = new ResizeObserver(() => {
    document.body.style.setProperty('--head', header.offsetTop + header.offsetHeight + 'px');
  });
  headerWatcher.observe(header);

  // 글 길이에 맞춰 입력칸을 늘립니다. 잠깐 줄어드는 동안 화면이 튀지 않게 스크롤을 지킵니다.
  function grow(textarea) {
    const page = textarea.closest('.page'), top = page?.scrollTop;
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 2 + 'px';
    if (page) page.scrollTop = top;
  }

  return { show, draw, grow, current: () => now, onShow: (run) => listeners.push(run) };
})();
