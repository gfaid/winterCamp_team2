/**
 * GitHub 작업 브랜치를 드라이브 폴더에 그대로 복사한다. 구글 계정 안에서 돌아 컴퓨터가 꺼져 있어도 된다.
 * 처음 한 번 `setup`을 실행하면 한 시간마다 스스로 확인한다. 멈추려면 `stop`을 실행한다.
 *
 * 이 스크립트가 올린 파일만 바꾸고 지운다. 직접 넣은 파일과 APK는 건드리지 않는다.
 * testImg는 드라이브가 기준이므로 저장소에 같은 폴더가 생겨도 덮지 않는다.
 * 지운 파일은 휴지통에 30일 동안 남는다.
 */
const CONFIG = {
  folderId: '', // 드라이브 폴더 주소의 마지막 부분
  repo: 'winterCampTeam2/winterCamp_team2',
  branch: 'claude/affectionate-brown-y8hms3',
  driveOwned: ['testImg/'],
  movedIntoRaw: 'careMate_structure.pdf',
};

const STATE_FILE = '_github_sync.json';
const WORK_MS = 4.5 * 60 * 1000; // 한 번에 6분까지만 돌 수 있다
const TEXT_FILE =
  /(\.(ts|tsx|js|mjs|cjs|json|md|sql|toml|ya?ml|txt|csv|css|kt|gradle|xml|py|sh|gs|podspec|lock)|^\.[\w.]+)$/i;

function setup() {
  stop();
  ScriptApp.newTrigger('sync').timeBased().everyHours(1).create();
  sync();
}

function stop() {
  ScriptApp.getProjectTriggers().forEach((trigger) => ScriptApp.deleteTrigger(trigger));
}

/** 시간이 모자라 멈춘 복사를 이어 한다. */
function resume() {
  clearResume();
  sync();
}

function sync() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return console.log('이미 맞추는 중입니다.');
  try {
    const started = Date.now();
    const root = DriveApp.getFolderById(CONFIG.folderId);
    const state = loadState(root);
    const commit = latestCommit();
    if (state.commit === commit && state.branch === CONFIG.branch) return console.log('바뀐 것이 없습니다.');

    const files = download(commit);
    const done = apply(root, state, files, () => Date.now() - started > WORK_MS);
    if (done) {
      state.commit = commit;
      state.branch = CONFIG.branch;
    }
    saveState(root, state);
    if (!done) {
      clearResume();
      ScriptApp.newTrigger('resume').timeBased().after(60 * 1000).create();
    }
    const count = Object.keys(state.files).length;
    console.log(done ? `다 맞췄습니다. 파일 ${count}개` : `${count}/${files.size}개를 맞췄습니다. 1분 뒤에 이어서 합니다.`);
  } finally {
    lock.releaseLock();
  }
}

function latestCommit() {
  const url = `https://github.com/${CONFIG.repo}.git/info/refs?service=git-upload-pack`;
  const lines = UrlFetchApp.fetch(url).getContentText().split('\n');
  const line = lines.find((text) => text.trim().endsWith(` refs/heads/${CONFIG.branch}`));
  if (!line) throw new Error(`GitHub에 ${CONFIG.branch} 브랜치가 없습니다.`);
  return line.trim().split(' ')[0].slice(-40);
}

/** 저장소의 파일을 `경로 → 내용`으로 돌려준다. */
function download(commit) {
  const zip = UrlFetchApp.fetch(`https://codeload.github.com/${CONFIG.repo}/zip/${commit}`).getBlob();
  const files = new Map();
  for (const blob of Utilities.unzip(zip.setContentType('application/zip'))) {
    const path = blob.getName().split('/').slice(1).join('/');
    if (!path || path.endsWith('/')) continue;
    if (CONFIG.driveOwned.some((folder) => path.startsWith(folder))) continue;
    files.set(path, blob);
  }
  return files;
}

/** 다 맞췄으면 true, 시간이 다 되어 멈췄으면 false. */
function apply(root, state, files, outOfTime) {
  const gone = Object.keys(state.files).filter((path) => !files.has(path));
  if (files.size === 0 || (gone.length > 50 && gone.length > files.size / 2)) {
    throw new Error(`지울 파일이 ${gone.length}개라 멈췄습니다. 브랜치 이름을 확인해 주세요.`);
  }

  const folders = new Map([['', root]]);
  for (const [path, blob] of files) {
    if (outOfTime()) return false;
    const hash = md5(blob);
    const old = state.files[path];
    if (old && old.hash === hash) continue;

    const cut = path.lastIndexOf('/');
    const name = path.slice(cut + 1);
    const folder = openFolder(folders, path.slice(0, Math.max(cut, 0)));
    const same = listNamed(folder, name);
    const kept = same.find((file) => md5(file.getBlob()) === hash);
    if (TEXT_FILE.test(name)) blob.setContentType('text/plain');
    // 새 파일을 만든 뒤에 옛 파일을 버려야 중간에 멈춰도 내용이 사라지지 않는다.
    const file = kept || folder.createFile(blob.setName(name));
    same.filter((other) => other !== kept).forEach((other) => other.setTrashed(true));
    state.files[path] = { id: file.getId(), hash };
  }

  for (const path of gone) {
    if (outOfTime()) return false;
    trash(state.files[path].id);
    delete state.files[path];
  }
  tidyMoved(root, state);
  return true;
}

/** 맨 위에 있던 파일을 raw로 옮겼으므로, 내용이 같을 때만 맨 위의 것을 버린다. */
function tidyMoved(root, state) {
  const moved = state.files[`raw/${CONFIG.movedIntoRaw}`];
  if (!moved) return;
  listNamed(root, CONFIG.movedIntoRaw)
    .filter((file) => md5(file.getBlob()) === moved.hash)
    .forEach((file) => file.setTrashed(true));
}

function openFolder(folders, path) {
  if (folders.has(path)) return folders.get(path);
  const cut = path.lastIndexOf('/');
  const parent = openFolder(folders, path.slice(0, Math.max(cut, 0)));
  const name = path.slice(cut + 1);
  const found = parent.getFoldersByName(name);
  const folder = found.hasNext() ? found.next() : parent.createFolder(name);
  folders.set(path, folder);
  return folder;
}

function listNamed(folder, name) {
  const found = folder.getFilesByName(name);
  const files = [];
  while (found.hasNext()) files.push(found.next());
  return files.filter((file) => !file.isTrashed());
}

function trash(id) {
  try {
    DriveApp.getFileById(id).setTrashed(true);
  } catch (error) {
    console.log('이미 없는 파일입니다.');
  }
}

function md5(blob) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, blob.getBytes());
  return digest.map((byte) => (byte & 255).toString(16).padStart(2, '0')).join('');
}

function loadState(root) {
  const [file] = listNamed(root, STATE_FILE);
  return file ? JSON.parse(file.getBlob().getDataAsString()) : { files: {} };
}

function saveState(root, state) {
  const text = JSON.stringify(state);
  const [file] = listNamed(root, STATE_FILE);
  if (file) file.setContent(text);
  else root.createFile(STATE_FILE, text, 'application/json');
}

function clearResume() {
  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === 'resume')
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger));
}
