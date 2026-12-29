import { installChunkLoader, installLocation, installPhoneSize, installStorage } from './browser';
import { openDatabase } from './db';
import { ORIGIN, startServer } from './server';
import { installSockets } from './sockets';

/** index.html이 압축을 푼 재료를 넘겨 부른다. */
globalThis.startDemo = async ({ app, fonts, files, ...engine }) => {
  installStorage();
  installLocation();
  installPhoneSize(document.getElementById('root'));
  installChunkLoader();
  globalThis.__demoFonts = fonts;
  globalThis.__demoFiles = files;
  await openDatabase(engine);
  await startServer();
  installSockets(ORIGIN);
  const script = document.createElement('script');
  script.textContent = app;
  document.head.append(script);
};
