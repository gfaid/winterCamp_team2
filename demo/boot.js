// 압축해 넣은 재료를 풀어 앱을 켠다. bundle.mjs가 두 데모의 HTML 끝에 붙인다.
(async () => {
  const loading = document.getElementById('loading');
  const take = (id) => {
    const block = document.getElementById(`demo-${id}`);
    const text = block.textContent;
    block.remove();
    return text;
  };
  const unpack = async (id) => {
    const bytes = Uint8Array.from(atob(take(id)), (c) => c.charCodeAt(0));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
  };
  try {
    const fonts = JSON.parse(take('fonts'));
    const files = JSON.parse(take('files'));
    // 안내 글에도 앱과 같은 글꼴을 쓴다.
    for (const [name, source] of Object.entries(fonts)) document.fonts.add(new FontFace(name, `url(${source})`));
    const [server, app, pgliteWasm, initdbWasm, data] = await Promise.all([
      unpack('server').then((r) => r.text()),
      unpack('app').then((r) => r.text()),
      unpack('pgliteWasm').then((r) => r.arrayBuffer()),
      unpack('initdbWasm').then((r) => r.arrayBuffer()),
      unpack('data').then((r) => r.arrayBuffer()),
    ]);
    const script = document.createElement('script');
    script.textContent = server;
    document.head.append(script);
    await window.startDemo({ app, fonts, files, pgliteWasm, initdbWasm, data });
    loading.remove();
  } catch (error) {
    loading.innerHTML = '<span>데모를 열지 못했어요. 최신 Chrome, Edge, Safari에서 다시 열어 주세요.</span>';
    throw error;
  }
})();
