import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { E2E } from './env.mjs';

/** Firebase CLI rejects relative paths outside the config folder, so the config is written with absolute paths. */
const repo = resolve(import.meta.dirname, '..', '..');
const configPath = join(tmpdir(), 'hungtran-pm-e2e-firebase.json');
writeFileSync(configPath, JSON.stringify({
  firestore: {
    rules: join(repo, 'firestore.rules').replaceAll('\\', '/'),
    indexes: join(repo, 'firestore.indexes.json').replaceAll('\\', '/'),
  },
  emulators: {
    firestore: { host: E2E.host, port: E2E.firestorePort },
    auth: { host: E2E.host, port: E2E.authPort },
    hub: { host: E2E.host, port: 4410 },
    logging: { host: E2E.host, port: 4510 },
    ui: { enabled: false },
    singleProjectMode: true,
  },
}, null, 2));

const args = ['firebase', 'emulators:start', '--config', configPath, '--project', E2E.projectId, '--only', 'firestore,auth'];
const child = spawn('npx', args, { cwd: repo, stdio: 'inherit', shell: process.platform === 'win32' });
child.on('exit', (code) => process.exit(code ?? 0));
