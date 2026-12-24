// 상품 사진끼리 직접 비교한다. AI를 부르지 않고 브라우저 안에서 배경을 지우고 모양, 색, 무늬 위치를 맞춰 본다.
// 쇼핑몰들은 같은 공식 사진을 쓰는 일이 많아서, 이름이 달라도 같은 사진이면 바로 찾아낸다.
window.photoMatch = (() => {
  const N = 40;
  const lab = (r, g, b) => {
    const f = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, c = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
    r = f(r); g = f(g); b = f(b);
    const x = c((.4124 * r + .3576 * g + .1805 * b) / .95047), y = c(.2126 * r + .7152 * g + .0722 * b), z = c((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  // 사진 하나를 배경이 빠진 40x40 격자로 줄인다. 배경이 단색이 아니면 flat이 false다.
  async function read(blob) {
    const b = await createImageBitmap(blob), k = Math.min(1, 256 / Math.max(b.width, b.height)), w = Math.max(8, b.width * k | 0), h = Math.max(8, b.height * k | 0);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(b, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, px = (i, j) => { const o = (j * w + i) * 4; return [d[o], d[o + 1], d[o + 2]] };
    const edge = []; for (let i = 2; i < w - 2; i += 3) edge.push(px(i, 2), px(i, h - 3)); for (let j = 2; j < h - 2; j += 3) edge.push(px(2, j), px(w - 3, j));
    const med = n => edge.map(e => e[n]).sort((p, q) => p - q)[edge.length >> 1], bg = [med(0), med(1), med(2)];
    const far = p => Math.max(Math.abs(p[0] - bg[0]), Math.abs(p[1] - bg[1]), Math.abs(p[2] - bg[2])) > 26;
    const flat = edge.filter(e => !far(e)).length / edge.length > .85;
    const cols = new Int32Array(w), rows = new Int32Array(h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (far(px(i, j))) { cols[i]++; rows[j]++ }
    const span = (v, m) => { let s = 0, e = v.length - 1; while (s < e && v[s] < m) s++; while (e > s && v[e] < m) e--; return [s, e + 1] };
    const [l, r] = span(cols, h * .02), [t, u] = span(rows, w * .02), bw = Math.max(1, r - l), bh = Math.max(1, u - t);
    const mask = new Float32Array(N * N), L = new Float32Array(N * N), A = new Float32Array(N * N), B = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let q = 0; q < N; q++) {
      let n = 0, on = 0, s = [0, 0, 0];
      for (let j = t + bh * y / N | 0; j < Math.max(t + bh * (y + 1) / N, (t + bh * y / N | 0) + 1) && j < h; j++) for (let i = l + bw * q / N | 0; i < Math.max(l + bw * (q + 1) / N, (l + bw * q / N | 0) + 1) && i < w; i++) {
        const p = px(i, j); n++; if (far(p)) on++; s[0] += p[0]; s[1] += p[1]; s[2] += p[2];
      }
      const o = y * N + q, v = lab(s[0] / n, s[1] / n, s[2] / n); mask[o] = on / n; L[o] = v[0]; A[o] = v[1]; B[o] = v[2];
    }
    return { flat, ratio: bw / bh, mask, L, A, B };
  }
  // 두 사진을 비교한다. shape: 윤곽, color: 색 차이(작을수록 같다), detail: 주머니나 로고 같은 명암 위치, score: 0~100
  function compare(a, b) {
    let best = null;
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
      let i = 0, u = 0, n = 0, dc = 0, sa = 0, sb = 0, ca = [0, 0, 0], cb = [0, 0, 0]; const P = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
        const p = y * N + x, q = Y * N + X; i += Math.min(a.mask[p], b.mask[q]); u += Math.max(a.mask[p], b.mask[q]);
        if (a.mask[p] > .9 && b.mask[q] > .9) { n++; sa += a.L[p]; sb += b.L[q]; P.push([p, q]); ca[0] += a.L[p]; ca[1] += a.A[p]; ca[2] += a.B[p]; cb[0] += b.L[q]; cb[1] += b.A[q]; cb[2] += b.B[q] }
      }
      if (n < 40) continue; sa /= n; sb /= n;
      let ab = 0, aa = 0, bb = 0; for (const [p, q] of P) { const v = a.L[p] - sa, w = b.L[q] - sb; ab += v * w; aa += v * v; bb += w * w; dc += Math.hypot(a.L[p] - b.L[q], a.A[p] - b.A[q], a.B[p] - b.B[q]) }
      const detail = ab / Math.sqrt(aa * bb || 1), shape = i / (u || 1);
      const tone = Math.hypot((ca[0] - cb[0]) / n * .6, (ca[1] - cb[1]) / n, (ca[2] - cb[2]) / n);
      const v = { shape, detail, color: dc / n, tone }; if (!best || v.detail + v.shape > best.detail + best.shape) best = v;
    }
    if (!best) return { score: 0, shape: 0, detail: 0, color: 99, tone: 99 };
    best.flat = a.flat && b.flat;
    const ratio = Math.min(a.ratio, b.ratio) / Math.max(a.ratio, b.ratio), c = Math.max(0, 1 - best.tone / 30);
    best.ratio = ratio; best.score = Math.round(100 * Math.max(0, .35 * best.shape * ratio + .4 * Math.max(0, best.detail) + .25 * c));
    // 배경이 단순하고 모든 값이 거의 겹치면 같은 상품 사진으로 본다
    best.same = best.flat && ratio > .95 && best.shape > .92 && best.detail > .85 && best.tone < 6;
    return best;
  }
  return { read, compare };
})();
