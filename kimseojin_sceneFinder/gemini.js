// Gemini 연결. 키는 저장소에 없고, 입력한 사람의 브라우저에만 저장된다
const GKEY = 'scenefinder-gemini-key', MODEL = 'gemini-3.8-flash';
const getKey = () => { try { return localStorage.getItem(GKEY) || '' } catch { return window._key || '' } };
const setKey = k => { window._key = k; try { k ? localStorage.setItem(GKEY, k) : localStorage.removeItem(GKEY) } catch {} S.sample = k ? gemini : null; $('aikey').textContent = k ? 'AI 연결됨' : 'AI 연결' };
const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b) });
const GERR = { 400: '요청을 처리하지 못했어요. 키가 맞는지 확인해주세요.', 401: 'API 키가 맞지 않아요. 다시 연결해주세요.', 403: 'API 키가 막혔거나 권한이 없어요. 새 키로 연결해주세요.', 404: `이 키로는 ${MODEL} 모델을 쓸 수 없어요.`, 429: '무료 사용 한도에 닿았어요. 잠시 뒤에 다시 해주세요.', 503: 'Gemini가 붐비고 있어요. 잠시 뒤에 다시 해주세요.' };
async function callGemini(input, o = {}, json) {
  const turns = typeof input === 'string' ? [{ role: 'user', content: input }] : input, contents = [];
  for (const t of turns) { const role = t.role === 'assistant' ? 'model' : 'user', last = contents.at(-1); last?.role === role ? last.parts.push({ text: t.content }) : contents.push({ role, parts: [{ text: t.content }] }) }
  for (const i of o.images || []) contents.at(-1).parts.push({ inlineData: { mimeType: i.type || 'image/jpeg', data: await b64(i) } });
  const conf = { ...(json && { responseMimeType: 'application/json' }) }; let fast = o.modelTier === 'quick';
  for (let n = 0; ; n++) { let r; const generationConfig = { ...conf, ...(fast && { thinkingConfig: { thinkingLevel: 'low' } }) };
    try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', signal: o.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': getKey() }, body: JSON.stringify({ contents, generationConfig }) }) }
    catch (e) { throw e.name === 'AbortError' ? { code: 'cancelled' } : { local: 1, code: 'x', message: 'Gemini에 연결하지 못했어요. 인터넷을 확인해주세요.' } }
    if (r.ok) { const d = await r.json(), text = (d.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); if (!text) throw { local: 1, code: 'x', message: 'AI가 답을 만들지 못했어요. 다시 해주세요.' }; return text }
    if (r.status === 400 && fast) { fast = false; continue }
    if (r.status === 503 && n < 3) { await new Promise(ok => setTimeout(ok, 4000)); if (o.signal?.aborted) throw { code: 'cancelled' }; continue }
    throw { local: 1, code: 'x', message: GERR[r.status] || `Gemini 오류가 났어요. (${r.status})` } } }
const gemini = async (i, o) => { const text = await callGemini(i, o); o?.onText?.({ text }); return { text } };
gemini.json = async (i, o) => { const t = await callGemini(i, o, true); try { return JSON.parse(t) } catch { throw { local: 1, code: 'x', message: 'AI 답을 읽지 못했어요. 다시 해주세요.' } } };
gemini.limits = async () => ({ images: { maxCount: 6 } });
function needKey(then) { sheet('Gemini 연결하기', `<p>AI 분석, AI 검색, 장면 질문은 Gemini API 키가 있어야 해요. 나머지는 키 없이 다 쓸 수 있어요.</p><form class="ask"><input id="gkey" type="password" aria-label="Gemini API 키" placeholder="API 키 붙여넣기" autocomplete="off"><button class="btn">연결</button></form><p class="sm dim" style="margin-top:12px">키는 이 브라우저에만 저장되고 Google에만 보내요. 여러 사람이 쓰는 컴퓨터라면 쓰고 나서 연결을 끊어주세요. 키는 <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:inherit">Google AI Studio</a>에서 무료로 만들 수 있어요.</p>${getKey() ? '<button class="btn q" id="gdel" style="margin-top:12px">연결 끊기</button>' : ''}`);
  $('shbody').onclick = null; $('shbody').querySelector('form').onsubmit = e => { e.preventDefault(); const k = $('gkey').value.trim(); if (!k) return; setKey(k); $('sheet').close(); if (typeof then === 'function') return then(); toast('Gemini를 연결했어요. 하려던 것을 다시 눌러주세요.') }; if ($('gdel')) $('gdel').onclick = () => { setKey(''); $('sheet').close(); toast('연결을 끊었어요.') } }
$('aikey').onclick = () => needKey();
if (getKey()) $('aikey').textContent = 'AI 연결됨';
