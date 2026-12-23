// 웹 분석 엔진의 결과를 JSON으로 출력한다. backend/tests/test_parity.py 가 서버 엔진과 비교한다.
import { build } from 'esbuild'
const { outputFiles: [f] } = await build({ stdin: { contents: "export * from './src/engine.js'; export { makeSample } from './src/sample.js'", resolveDir: new URL('..', import.meta.url).pathname }, bundle: true, format: 'esm', write: false })
const { analyze, maskPII, makeSample } = await import('data:text/javascript;base64,' + Buffer.from(f.text).toString('base64'))
const extra = [['전화 010-1234-5678 메일 a.b@c.com 별로 안 좋아요', 2], ['', 3], ['좋아요', null], ['무향으로도 나왔으면~ 자극 덜해요!!', 4]]
process.stdout.write(JSON.stringify([...makeSample().reviews.map(r => [r.content, r.rating]), ...extra].map(([c, r]) => [c, r, analyze(c, r), maskPII(c)])))
