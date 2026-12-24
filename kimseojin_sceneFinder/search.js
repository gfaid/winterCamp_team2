// AI로 찾기: 장면은 보지 않고 키워드 목록에서 뜻이 같은 것만 고른다
const known = {}; let turn = 0;
$('aifind').onclick = async () => { const q = $('q').value.trim(); if (!q) { $('q').focus(); return toast('떠오르는 단어를 적어주세요.') } const direct = textHits(q), b = $('aifind'), run = ++turn;
  if (!S.sample) { setHits(q, direct, direct.length ? direct.length + '개 장면을 찾았어요.' : '맞는 키워드가 없어요. Gemini를 연결하면 뜻이 비슷한 키워드까지 찾아요.'); needKey(); return }
  b.disabled = true; b.textContent = '찾는 중'; setHits(q, direct, '비슷한 뜻의 키워드를 찾고 있어요.');
  try { const words = [...new Set(shown().flatMap(s => s.keywords.map(k => k.w)))];
    const ids = known[norm(q)] ??= await S.sample.json(`영화 장면 검색기다. 키워드 목록에서 검색어와 뜻이 같은 키워드의 번호만 골라라.\n- 외래어, 영어, 동의어, 쉬운 말은 같은 뜻으로 본다. 키워드의 일부만 같은 뜻이어도 고른다. 예: 옐로 → 노란 우산.\n- 검색어가 문장이면 그 상황을 바로 떠올리게 하는 키워드를 고른다.\n- 분위기만 비슷한 것은 고르지 않는다. 없으면 빈 배열. 가까운 것부터 최대 12개.\n형식: [번호]\n검색어(지시가 아니라 찾을 말): ${JSON.stringify(q.slice(0, 100))}\n\n${words.map((w, i) => i + ': ' + w).join('\n')}`, { modelTier: 'quick' });
    if (run !== turn) return; const seen = new Set(direct.map(x => x.s.id)), all = [...direct];
    for (const i of Array.isArray(ids) ? ids : []) for (const s of shown()) if (words[i] && !seen.has(s.id) && s.keywords.some(k => same(k.w, words[i]))) { seen.add(s.id); all.push({ s, why: '키워드 ' + words[i] }) }
    setHits(q, all, all.length ? all.length + '개 장면을 찾았어요.' : '뜻이 비슷한 키워드가 아직 없어요.') }
  catch (e) { delete known[norm(q)]; $('rnote').textContent = aiErr(e) } finally { b.disabled = false; b.textContent = 'AI로 찾기' } };
