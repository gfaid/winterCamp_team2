/* photos.js — 사진을 줄여서 저장하고 메모에 붙입니다. */
App.photos = (() => {
  const MAX = 1400; // 긴 변의 최대 크기(픽셀). 원본 그대로면 용량이 너무 커요

  // 저장된 사진 정보 → <img>에 넣을 주소
  function urlOf(photo) {
    if (photo.asset) return '/_blob/' + encodeURIComponent(photo.asset);
    return String(photo.data || '').startsWith('data:image/') ? photo.data : '';
  }

  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode(); // 열 수 없는 형식이면 여기서 오류가 납니다
      const ratio = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      const pen = canvas.getContext('2d');
      pen.fillStyle = '#fff'; // 투명한 부분은 흰색으로
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function store(file) {
    let canvas;
    try { canvas = await shrink(file); }
    catch { throw new Error('이 사진은 열 수 없어요. JPG나 PNG로 시도해 주세요'); }
    const size = { width: canvas.width, height: canvas.height };
    if (!App.storage.isCloud()) return { ...size, data: canvas.toDataURL('image/jpeg', 0.85) };

    const assets = await window.claude.use('assets');
    if (!assets) throw new Error('이 화면에서는 사진을 올릴 수 없어요');
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    try { return { ...size, asset: (await assets.upload(blob)).id }; }
    catch (error) { console.error(error); throw new Error('사진을 올리지 못했어요. 잠시 뒤 다시 시도해 주세요'); }
  }

  // 메모에 사진 붙이기. 성공하면 true
  async function attach(noteId, file) {
    App.toast('사진을 붙이는 중이에요');
    try {
      const photo = await store(file);
      if (App.editor.isOpen(noteId)) App.editor.setPhoto(photo);
      else if (App.inline.isEditing(noteId)) App.inline.setPhoto(photo);
      else {
        const note = App.state.notes.get(noteId);
        if (!note) throw new Error('메모가 없어져서 사진을 붙이지 못했어요');
        App.state.commit([App.state.change('notes', noteId, { ...note, photo })]);
      }
      App.toast('사진을 붙였어요');
    } catch (error) {
      App.toast(error.message);
    }
  }

  // 사진만으로 새 메모 만들기 (붙여넣기, 끌어다 놓기)
  async function newNote(file, near) {
    App.toast('사진을 붙이는 중이에요');
    try {
      const photo = await store(file);
      const note = App.notes.make({ ...App.notes.freeSpot(near), photo });
      App.state.commit([App.state.change('notes', note.id, note)]);
      App.toast('사진 메모를 꽂았어요', true);
    } catch (error) {
      App.toast(error.message);
    }
  }

  const imagesIn = (transfer) => [...(transfer?.files || [])].filter((f) => f.type.startsWith('image/'));
  return { urlOf, attach, newNote, imagesIn };
})();
