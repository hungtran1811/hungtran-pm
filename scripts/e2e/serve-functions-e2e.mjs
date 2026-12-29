import { applyEmulatorEnv, E2E } from './env.mjs';

applyEmulatorEnv();
const { installMockDrive } = await import('./mock-drive.mjs');
const { startFunctionsServer } = await import('../serve-drive-functions.mjs');

const drive = installMockDrive({ publicUploadBase: `http://localhost:${E2E.vitePort}` });
const counts = new Map();

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

startFunctionsServer({
  port: E2E.functionsPort,
  async extraRoute(req, res, url) {
    const name = url.pathname.replace(/^\/\.netlify\/functions/, '');
    if (name === '/__e2e/stats') {
      sendJson(res, 200, {
        requests: Object.fromEntries([...counts.entries()].sort()),
        drive: drive.stats,
        driveFiles: [...drive.files.values()].filter((file) => !file.mimeType?.includes('folder')).length,
      });
      return true;
    }
    if (name === '/__e2e/reset') {
      counts.clear();
      sendJson(res, 200, { ok: true });
      return true;
    }
    if (req.method !== 'OPTIONS') counts.set(name, (counts.get(name) || 0) + 1);
    return drive.handleUpload(req, res, url);
  },
});
console.log(`[e2e] functions on :${E2E.functionsPort} using Firestore emulator ${process.env.FIRESTORE_EMULATOR_HOST}`);
