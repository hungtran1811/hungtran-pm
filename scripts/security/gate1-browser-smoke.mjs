// Gate 1 browser smoke. Local emulators + fake fixtures only; never points at production.
// Usage: npm run smoke:gate1
// Drives an installed Edge/Chrome over CDP (no extra dependency). Screenshots go to SMOKE_OUT
// (default: <tmp>/hungtran-gate1-browser-smoke).
import { spawn, execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const PROJECT_ID = 'demo-hungtran-gate1';
const FIRESTORE = process.env.FIRESTORE_EMULATOR_HOST || '';
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST || '';
const LOCAL = /^(127\.0\.0\.1|localhost):\d+$/;
if (!LOCAL.test(FIRESTORE) || !LOCAL.test(AUTH)) {
  console.error('Refusing to run: Firestore and Auth emulators must be local (use npm run smoke:gate1).');
  process.exit(2);
}

const VITE_PORT = Number(process.env.SMOKE_VITE_PORT || 5179);
const CDP_PORT = Number(process.env.SMOKE_CDP_PORT || 9339);
const OUT = process.env.SMOKE_OUT || join(tmpdir(), 'hungtran-gate1-browser-smoke');
const APP = `http://127.0.0.1:${VITE_PORT}`;
const CLASS = 'SMOKE1';
const ADMIN_EMAIL = 'admin@smoke.test';
const ADMIN_PASSWORD = 'smoke-pass-123';
const STUDENTS = {
  'sv-a': { fullName: 'An Duyệt', state: 'approved' },
  'sv-b': { fullName: 'Bình Chờ', state: 'pending' },
  'sv-c': { fullName: 'Chi Mới', state: 'none' },
};
const SECRETS = [
  'DuAnBiMat', 'ChuDeRieng', 'GhiChuAdmin', 'repo-bi-mat', 'NoiDungBaoCaoBiMat', 'report-secret',
  'TenDangCho', 'SECRET-SMOKE', '73%', 'currentProgressPercent', 'projectStep', 'canSubmit',
];
// classes/{id} is readable for open classes as on main; studentAccessCode is the class alias students
// type, not personal data, so only per-student secrets apply to that document.
const PERSONAL_SECRETS = SECRETS.filter((secret) => secret !== 'SECRET-SMOKE');
const NEUTRAL_ANSWER = 'Yêu cầu đã được tiếp nhận để kiểm tra';
const STORED_CLAIMS = ['saved', 'persisted', 'createdId', 'reportId', 'receipt', 'replay', 'success', 'Đã gửi', 'Đã lưu', 'thành công'];
const STORED_CLAIMS_UI = ['Đã gửi', 'đã gửi', 'Đã lưu', 'đã lưu', 'thành công'];
const REPORT_DONE = '- Làm xong trang chủ smoke\n- Thêm menu điều hướng\n- Sửa lỗi giao diện điện thoại';
const REPORT_NEXT = '- Làm trang đăng nhập\n- Kiểm thử form đăng ký\n- Viết hướng dẫn sử dụng';
// Labels the pre-remediation UI used to reveal proposal state.
const STATE_WORDS = [
  'Đã duyệt', 'Chờ duyệt', 'Chưa gửi đề xuất', 'Đang làm sản phẩm', 'Đề xuất đã được duyệt', 'Chưa có tên dự án được duyệt',
  'Đề xuất đang chờ duyệt', 'đang chờ giáo viên duyệt', 'Cần gửi đề xuất dự án', 'approved', 'pending',
];

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
  type: 'service_account',
  project_id: PROJECT_ID,
  client_email: `smoke@${PROJECT_ID}.iam.gserviceaccount.com`,
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
});
process.env.GCLOUD_PROJECT = PROJECT_ID;
process.env.APP_CHECK_MODE = 'off';

const { getAdminDb } = await import('../../netlify/functions/_lib/firebaseAdmin.js');
const { STUDENT_REQUEST_RECEIVED } = await import('../../src/lib/studentPortalDto.js');
const results = [];
const check = (name, pass, detail = '') => results.push({ check: name, result: pass ? 'PASS' : 'FAIL', detail: String(detail).slice(0, 120) });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function loadRules() {
  const res = await fetch(`http://${FIRESTORE}/emulator/v1/projects/${PROJECT_ID}:securityRules`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: readFileSync('firestore.rules', 'utf8') }] } }),
  });
  if (!res.ok) throw new Error(`Could not load rules: ${res.status}`);
}

async function seed() {
  const db = getAdminDb();
  const lessons = [
    ['lesson-1', 1, 'Bài 1: HTML công khai'],
    ['lesson-2', 2, 'Bài 2: CSS công khai'],
    ['lesson-3', 3, 'Bài 3: Demo sản phẩm'],
  ];
  await Promise.all([
    db.doc(`admins/${ADMIN_EMAIL}`).set({ email: ADMIN_EMAIL, active: true, displayName: 'Admin Smoke' }),
    db.doc(`classes/${CLASS}`).set({
      classCode: CLASS, className: 'Lớp Smoke', status: 'active', hidden: false, finalMode: 'project',
      curriculumPhase: 'final', curriculumProgramId: 'web-smoke', curriculumCurrentSession: 3,
      curriculumExerciseVisibleSessions: [1, 2, 3], studentAccessCode: 'SECRET-SMOKE', createdAt: new Date(),
      activeSpySessionId: null,
    }),
    db.doc('spySessions/spy-smoke').set({
      classCode: CLASS, status: 'lobby', mode: 'classic', presentStudentIds: Object.keys(STUDENTS), createdAt: new Date(),
    }),
    db.doc('curriculumPrograms/web-smoke').set({
      active: true, name: 'Web Smoke', subject: 'Web', totalSessionCount: 14, knowledgePhaseEndSession: 2, finalMode: 'project',
      lessonsStorage: 'subcollection',
    }),
    ...lessons.map(([id, sessionNumber, title]) => db.doc(`curriculumPrograms/web-smoke/lessons/${id}`).set({
      id, sessionNumber, title, contentFormat: 'markdown', lectureMarkdown: `# ${title}\n\nNội dung công khai.`,
      contentMarkdown: `# ${title}\n\nNội dung công khai.`, exerciseMarkdown: 'Bài tập công khai.', exerciseVisible: true, archived: false,
    })),
    db.doc('students/sv-a').set({
      fullName: STUDENTS['sv-a'].fullName, classId: CLASS, active: true,
      projectName: 'DuAnBiMat', projectNameSubmission: 'DuAnBiMat', projectNameStatus: 'approved',
      projectTopic: 'ChuDeRieng', projectNameReviewNote: 'GhiChuAdmin',
      projectGithubUrl: 'https://github.com/private/repo-bi-mat', currentProgressPercent: 73,
      currentStage: 'Kiểm thử sản phẩm', currentStatus: 'Cần hỗ trợ', latestReportId: 'report-secret',
    }),
    db.doc('students/sv-b').set({
      fullName: STUDENTS['sv-b'].fullName, classId: CLASS, active: true,
      projectNameStatus: 'pending', projectNameSubmission: 'TenDangCho',
    }),
    db.doc('students/sv-c').set({ fullName: STUDENTS['sv-c'].fullName, classId: CLASS, active: true }),
    db.doc('reports/report-secret').set({
      classId: CLASS, classCode: CLASS, studentId: 'sv-a', studentName: STUDENTS['sv-a'].fullName,
      projectName: 'DuAnBiMat', progressPercent: 73, stage: 'Kiểm thử sản phẩm', status: 'Cần hỗ trợ',
      doneToday: 'NoiDungBaoCaoBiMat', nextGoal: 'Mục tiêu riêng tư', lessonKey: 'L02', source: 'student-form',
      submittedAt: new Date(), createdAt: new Date(), submittedDateKey: '2026-12-20',
    }),
  ]);
  await Promise.all(Object.keys(STUDENTS).map((id, index) => db.doc(`students/${id}`).set({
    fullNameKey: `smoke-${index}`, createdAt: new Date(), updatedAt: new Date(),
  }, { merge: true })));
  const signUp = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, returnSecureToken: true }),
  });
  if (!signUp.ok) throw new Error(`Could not create admin user: ${signUp.status}`);
}

async function startFunctions() {
  const handlers = {};
  for (const file of readdirSync('netlify/functions').filter((name) => name.endsWith('.js') && !name.endsWith('.test.js'))) {
    handlers[file.replace(/\.js$/, '')] = (await import(pathToFileURL(join(process.cwd(), 'netlify/functions', file)).href)).handler;
  }
  const server = createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://local');
    const handler = handlers[url.pathname.replace(/^\/\.netlify\/functions\//, '').replace(/^\//, '')];
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (!handler) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    try {
      const result = await handler({
        httpMethod: req.method,
        headers: { ...req.headers, 'x-nf-client-connection-ip': '127.0.0.1' },
        body: chunks.length ? Buffer.concat(chunks).toString('utf8') : '',
        queryStringParameters: Object.fromEntries(url.searchParams),
      });
      res.writeHead(result.statusCode || 200, result.headers || {});
      res.end(result.body || '');
    } catch (error) {
      console.error('[smoke functions]', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'smoke handler failed' }));
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

function startVite(functionsPort) {
  const env = {
    ...process.env,
    FUNCTIONS_PORT: String(functionsPort),
    VITE_FIREBASE_API_KEY: 'demo-key',
    VITE_FIREBASE_AUTH_DOMAIN: `${PROJECT_ID}.firebaseapp.com`,
    VITE_FIREBASE_PROJECT_ID: PROJECT_ID,
    VITE_FIREBASE_STORAGE_BUCKET: `${PROJECT_ID}.appspot.com`,
    VITE_FIREBASE_MESSAGING_SENDER_ID: '1',
    VITE_FIREBASE_APP_ID: '1:1:web:smoke',
    VITE_APPCHECK_SITE_KEY: '',
    VITE_FIRESTORE_EMULATOR_HOST: FIRESTORE,
    VITE_AUTH_EMULATOR_HOST: AUTH,
  };
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(VITE_PORT), '--strictPort', '--host', '127.0.0.1'], { env, stdio: 'pipe' });
  child.stderr.on('data', (chunk) => process.stderr.write(`[vite] ${chunk}`));
  if (process.env.SMOKE_VERBOSE) child.stdout.on('data', (chunk) => process.stdout.write(`[vite] ${chunk}`));
  else child.stdout.resume();
  return child;
}

async function waitHttp(url, timeoutMs = 60000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await sleep(300);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function browserPath() {
  const candidates = [
    process.env.SMOKE_BROWSER,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  const found = candidates.find((path) => existsSync(path));
  if (!found) throw new Error('No Edge/Chrome found. Set SMOKE_BROWSER.');
  return found;
}

class Page {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.listeners.forEach((fn) => fn(msg));
      }
    });
  }

  open() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  async eval(expression) {
    const out = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description || 'evaluate failed');
    return out.result.value;
  }

  async goto(url) {
    // Without the marker, readyState of the page being left can satisfy the wait.
    await this.eval('window.__smokeLeaving = true').catch(() => {});
    await this.send('Page.navigate', { url });
    await this.waitFor('!window.__smokeLeaving && document.readyState === "complete"');
  }

  async waitFor(expression, timeoutMs = 20000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      try {
        if (await this.eval(`Boolean(${expression})`)) return true;
      } catch {
        // page navigating
      }
      await sleep(200);
    }
    throw new Error(`Timed out waiting for: ${expression}`);
  }

  waitText(text, timeoutMs) {
    return this.waitFor(`document.body && document.body.innerText.includes(${JSON.stringify(text)})`, timeoutMs);
  }

  text() {
    return this.eval('document.body.innerText');
  }

  clickText(text, selector = 'button, a, summary') {
    return this.eval(`(() => {
      const el = [...document.querySelectorAll(${JSON.stringify(selector)})]
        .find((node) => node.innerText && node.innerText.trim().includes(${JSON.stringify(text)}));
      if (!el) return false;
      el.click();
      return true;
    })()`);
  }

  fill(selector, value) {
    return this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
  }

  async screenshot(name) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    const file = join(OUT, `${name}.png`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  }
}

function findLeaks(text, words = [...SECRETS, ...STATE_WORDS]) {
  return words.filter((word) => text.includes(word));
}

async function pickStudent(page, fullName) {
  // The header also shows the current student's name; wait for the roster button itself.
  await page.waitFor(`[...document.querySelectorAll('button')].some((node) => node.innerText && node.innerText.includes(${JSON.stringify(fullName)}))`);
  const clicked = await page.clickText(fullName, 'button');
  if (!clicked) throw new Error(`Roster button not found for ${fullName}`);
  await page.waitText(`Xin chào, ${fullName}!`);
}

// One browser context per student, like one device per student. Every full page load leaves a Listen
// request open on the HTTP/1.1 emulator, so after about six loads in one context the Firestore client
// stalls ("Could not reach Cloud Firestore backend"). The same stall happens on 021e15b.
async function openProjectAs(openDevice, id) {
  const page = await openDevice();
  await page.goto(`${APP}/c/${CLASS}`);
  await pickStudent(page, STUDENTS[id].fullName);
  await page.goto(`${APP}/c/${CLASS}/project`);
  for (const text of [STUDENTS[id].fullName, 'Đề xuất sản phẩm cá nhân', 'Gửi báo cáo', 'Bài 3: Demo sản phẩm']) {
    await page.waitText(text);
  }
  await sleep(800);
  return page;
}

async function projectPageText(page, fullName) {
  await sleep(800);
  return (await page.text()).split(fullName).join('<TEN>');
}

const REPORT_BUTTON = `[...document.querySelectorAll('form button[type="submit"]')].find((b) => b.innerText.includes('Gửi báo cáo'))`;

async function submitReport(page) {
  const filled = await page.eval(`(() => {
    const button = ${REPORT_BUTTON};
    if (!button) return false;
    const areas = button.closest('form').querySelectorAll('textarea');
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    [${JSON.stringify(REPORT_DONE)}, ${JSON.stringify(REPORT_NEXT)}].forEach((value, index) => {
      set.call(areas[index], value);
      areas[index].dispatchEvent(new Event('input', { bubbles: true }));
    });
    return true;
  })()`);
  if (!filled) throw new Error('Report form not found');
  await sleep(300);
  await page.eval(`${REPORT_BUTTON}.click()`);
  await page.waitText(NEUTRAL_ANSWER, 15000);
  await sleep(500);
}

function normalizedAction(call) {
  if (!call) return 'missing';
  return JSON.stringify({ status: call.status, body: JSON.parse(call.body) });
}

// Proposal and report answers must be the neutral message and nothing that hints at a stored write.
function checkNeutralAnswer(label, bodies) {
  const expected = JSON.stringify({ status: 200, body: { message: STUDENT_REQUEST_RECEIVED } });
  const claims = [...new Set(bodies.flatMap((body) => STORED_CLAIMS.filter((word) => body.includes(word))))];
  check(label, bodies.length > 0 && bodies.every((body) => body === expected) && claims.length === 0, claims.join(',') || bodies[0]);
}

function storedClaimsIn(text) {
  return STORED_CLAIMS_UI.filter((word) => text.includes(word));
}

async function deviceReceiptKinds(page) {
  return page.eval(`Object.keys(localStorage)
    .filter((key) => key.startsWith('hungtran-receipt:'))
    .flatMap((key) => { try { return JSON.parse(localStorage.getItem(key)).map((row) => row.kind); } catch { return ['unreadable']; } })`);
}

async function run(page) {
  // 1. Class code entry + name pick (no login).
  await page.goto(`${APP}/`);
  await page.waitFor('document.querySelector(\'input[placeholder^="GB25"]\')');
  await page.fill('input[placeholder^="GB25"]', CLASS);
  await page.eval('document.querySelector(\'input[placeholder^="GB25"]\').form.requestSubmit()');
  await page.waitText(STUDENTS['sv-a'].fullName);
  const rosterText = await page.text();
  check('Student: class code entry opens the roster without login', rosterText.includes('Bình Chờ') && rosterText.includes('Chi Mới'), await page.screenshot('01-roster'));
  check('Student: roster shows no private data', findLeaks(rosterText).length === 0, findLeaks(rosterText).join(',') || 'clean');

  await pickStudent(page, STUDENTS['sv-a'].fullName);
  await sleep(800);
  const homeText = await page.text();
  check('Student home: name pick works, lessons summary visible', homeText.includes('Hành trình học tập') && homeText.includes('3/14'), await page.screenshot('02-home-approved'));
  check('Student home: no progress, report, project name, link, or state', findLeaks(homeText).length === 0, findLeaks(homeText).join(',') || 'clean');

  // Mini-game entry as on main: the teacher opens a Spy session and the class-level pointer reaches
  // the open portal through the live class document, not the 30 s context refresh.
  await sleep(1500);
  const spyStarted = Date.now();
  await getAdminDb().doc(`classes/${CLASS}`).update({ activeSpySessionId: 'spy-smoke' });
  const spyBanner = await page.waitText('Truy tìm gián điệp đang diễn ra', 10000).then(() => true).catch(() => false);
  const spyMs = Date.now() - spyStarted;
  await page.screenshot('02b-spy-banner');
  check('Student home: Spy banner appears in realtime after the session opens (<= 5 s)', spyBanner && spyMs <= 5000, `${spyMs} ms`);
  if (spyBanner) {
    await page.clickText('Tham gia', 'button');
    await page.waitFor('location.search.includes("spy=spy-smoke")', 10000).catch(() => {});
    await page.waitText('Truy tìm gián điệp', 10000).catch(() => {});
    check('Student: Spy join opens the game view', await page.eval('location.search.includes("spy=spy-smoke")'), await page.screenshot('02c-spy-view'));
  }
  // The teacher closes the session, so later pages do not keep Spy listeners open on the emulator.
  await getAdminDb().doc(`classes/${CLASS}`).update({ activeSpySessionId: null });

  // 2. Public lessons still work.
  await page.goto(`${APP}/c/${CLASS}/lessons`);
  await page.waitText('Bài 3: Demo sản phẩm');
  await sleep(1000);
  const lessonsText = await page.text();
  const lessonBody = await page.eval(`[document.body.innerText, ...[...document.querySelectorAll('iframe')].map((frame) => {
    try { return (frame.srcdoc || '') + (frame.contentDocument?.body?.innerText || ''); } catch { return frame.srcdoc || ''; }
  })].join(' ')`);
  check('Student lessons: public lesson content renders', lessonBody.includes('Nội dung công khai.'), await page.screenshot('03-lessons'));
  check('Student lessons: no private data', findLeaks(lessonsText).length === 0, findLeaks(lessonsText).join(',') || 'clean');
}

async function runProject(openDevice, network) {
  // 3. Project page identical for approved / pending / no proposal.
  const projectTexts = {};
  for (const [id, shot] of [['sv-a', '04-project-approved'], ['sv-b', '05-project-pending'], ['sv-c', '05-project-none']]) {
    const page = await openProjectAs(openDevice, id);
    projectTexts[STUDENTS[id].state] = await projectPageText(page, STUDENTS[id].fullName);
    await page.screenshot(shot);
  }
  for (const [state, text] of Object.entries(projectTexts)) writeFileSync(join(OUT, `project-${state}.txt`), text);
  const variants = new Set(Object.values(projectTexts));
  check('Student project: page identical for approved, pending, and no proposal', variants.size === 1, `${variants.size} variant(s)`);
  check('Student project: no progress, report, project name, link, or state', findLeaks(projectTexts.approved).length === 0, findLeaks(projectTexts.approved).join(',') || 'clean');
  check('Student project: proposal and report forms available', projectTexts.approved.includes('Gửi đề xuất dự án') && projectTexts.approved.includes('Gửi báo cáo'), 'forms present');

  // 4. Resubmitting as the approved student keeps the approved name; response matches a new student.
  const proposalBodies = [];
  const proposalClaims = [];
  const receiptKinds = [];
  for (const id of ['sv-c', 'sv-a']) {
    const page = await openProjectAs(openDevice, id);
    const before = network.length;
    await page.fill('details form input[placeholder^="Ví dụ: Website"]', 'Website thư viện smoke');
    await page.fill('details form input[placeholder^="Ví dụ: Quản lý"]', 'Quản lý sách');
    const areas = 'details form textarea';
    await page.eval(`(() => {
      const [problem, features] = document.querySelectorAll(${JSON.stringify(areas)});
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      set.call(problem, 'Lớp khó tìm sách, web giúp tra nhanh.');
      problem.dispatchEvent(new Event('input', { bubbles: true }));
      set.call(features, 'Tìm sách, mượn sách, trả sách.');
      features.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
    await page.clickText('Gửi đề xuất dự án', 'details form button');
    await page.waitText(NEUTRAL_ANSWER);
    await sleep(500);
    proposalClaims.push(...storedClaimsIn(await page.text()));
    const call = network.slice(before).find((row) => row.url.includes('student-action'));
    proposalBodies.push(normalizedAction(call));
    receiptKinds.push(...await deviceReceiptKinds(page));
    await page.screenshot(`06-proposal-${STUDENTS[id].state}`);
  }
  check('Student proposal: same response for new and approved student', proposalBodies[0] !== 'missing' && proposalBodies[0] === proposalBodies[1], proposalBodies[0]);
  checkNeutralAnswer('Student proposal: response is the neutral message, no stored claim', proposalBodies);
  check('Student proposal UI: no "sent/saved" confirmation after submitting', proposalClaims.length === 0, proposalClaims.join(',') || 'neutral');
  const db = getAdminDb();
  const approvedDoc = (await db.doc('students/sv-a').get()).data();
  const noneDoc = (await db.doc('students/sv-c').get()).data();
  check('Data: approved project name untouched after resubmission', approvedDoc.projectNameStatus === 'approved' && approvedDoc.projectName === 'DuAnBiMat', approvedDoc.projectNameStatus);
  check('Data: new student proposal stored as pending for admin', noneDoc.projectNameStatus === 'pending', noneDoc.projectNameStatus);

  // 4b. Reports: one answer for every student; only the approved project name stores a report.
  const reportBodies = [];
  const reportClaims = {};
  const reportTimes = [];
  let page;
  for (const id of ['sv-a', 'sv-c']) {
    page = await openProjectAs(openDevice, id);
    const before = network.length;
    const started = Date.now();
    await submitReport(page);
    reportTimes.push(Date.now() - started);
    reportClaims[STUDENTS[id].state] = storedClaimsIn(await page.text());
    reportBodies.push(normalizedAction(network.slice(before).find((row) => row.url.includes('student-action'))));
    receiptKinds.push(...await deviceReceiptKinds(page));
    await page.screenshot(`06b-report-${STUDENTS[id].state}`);
  }
  check('Student report: same response for approved and not-yet-approved student', reportBodies[0] !== 'missing' && reportBodies[0] === reportBodies[1], reportBodies[0]);
  checkNeutralAnswer('Student report: response is the neutral message, no saved field or report id', reportBodies);
  check(
    'Student report UI: no "sent/saved" confirmation for either student',
    Object.values(reportClaims).every((claims) => claims.length === 0),
    JSON.stringify(reportClaims),
  );
  check('Student report: both submissions take the padded time (>= 600 ms)', reportTimes.every((ms) => ms >= 600), reportTimes.map((ms) => `${ms} ms`).join(', '));
  check('Student devices: no proposal or report receipt in localStorage', !receiptKinds.some((kind) => ['proposal', 'report', 'unreadable'].includes(kind)), receiptKinds.join(',') || 'none');
  const storedReports = (await db.collection('reports').get()).docs.filter((snap) => snap.id !== 'report-secret');
  const reportOwners = storedReports.map((snap) => snap.get('studentId')).sort();
  check('Data: report stored only for the approved project name', reportOwners.join(',') === 'sv-a', reportOwners.join(',') || 'none');
  const newReportPath = storedReports[0] ? `reports/${storedReports[0].id}` : 'reports/missing';

  // 5. Every function response the portal received is free of private data.
  const networkWords = [...SECRETS, 'approved', 'pending', 'rejected'];
  const leakyResponses = network.filter((row) => findLeaks(row.body, networkWords).length);
  check(
    'Network: no function response carried private data or state',
    leakyResponses.length === 0,
    leakyResponses.map((row) => `${row.url.split('/').pop()}:${findLeaks(row.body, networkWords).join('+')}`).join(' ') || `${network.length} responses clean`,
  );
  const workspace = network.filter((row) => row.url.includes('student-workspace')).map((row) => Object.keys(JSON.parse(row.body).student || {}).sort().join(','));
  check('Network: student-workspace payload is only id + fullName', workspace.length > 0 && workspace.every((keys) => keys === 'fullName,id'), [...new Set(workspace)].join(' | '));

  // 6. Direct URLs from the student's browser.
  const direct = await page.eval(`(async () => {
    const base = 'http://${FIRESTORE}/v1/projects/${PROJECT_ID}/databases/(default)/documents';
    const doc = async (path) => { const r = await fetch(base + '/' + path); return [path, r.status, await r.text()]; };
    const query = async (field, value) => {
      const r = await fetch(base + ':runQuery', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'students' }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } } } }) });
      return ['query students ' + field + '==' + value, r.status, await r.text()];
    };
    return [await doc('students/sv-a'), await doc('students/sv-b'), await doc('reports/report-secret'), await doc(${JSON.stringify(newReportPath)}), await doc('classes/${CLASS}'), await query('projectNameStatus', 'approved'), await query('classId', '${CLASS}')];
  })()`);
  for (const [label, status, body] of direct) {
    if (label === `classes/${CLASS}`) {
      const leaks = findLeaks(body, [...PERSONAL_SECRETS, ...STATE_WORDS]);
      check(`Direct URL (browser): ${label} open class readable as on main, no personal data`, status === 200 && leaks.length === 0, `${status} ${leaks.join(',') || 'clean'}`);
      continue;
    }
    check(`Direct URL (browser): ${label}`, status === 403 && findLeaks(body).length === 0, status);
  }
  await page.goto(`${APP}/.netlify/functions/student-workspace?classCode=${CLASS}&studentId=sv-a`);
  const getText = await page.text();
  check('Direct URL (browser): GET student-workspace with query params', getText.includes('error') && findLeaks(getText).length === 0, getText.slice(0, 80));
}

// Admin runs in its own browser context, like a teacher on a separate device. Sharing one profile with
// the student pages exhausts the HTTP/1.1 connection pool of the Firestore emulator's Listen channel.
async function runAdmin(page) {
  await page.goto(`${APP}/admin/students`);
  await page.waitText('Đăng nhập quản trị');
  const guardText = await page.text();
  check('Direct URL (browser): /admin/students as guest redirects to login', findLeaks(guardText).length === 0, await page.screenshot('07-admin-guard'));

  // 7. Admin still sees what it needs.
  await page.fill('input[type="email"]', ADMIN_EMAIL);
  await page.fill('input[placeholder="••••••••"]', ADMIN_PASSWORD);
  await page.eval('document.querySelector(\'input[type="email"]\').form.requestSubmit()');
  await page.waitFor('!location.pathname.startsWith("/admin/login")', 20000);
  await page.goto(`${APP}/admin/students?class=${CLASS}`);
  await page.waitText('An Duyệt', 30000);
  await sleep(1500);
  const adminStudents = await page.text();
  check('Admin: students page shows roster with project data', adminStudents.includes('Bình Chờ') && adminStudents.includes('DuAnBiMat'), await page.screenshot('08-admin-students'));
  await page.goto(`${APP}/admin/reports?class=${CLASS}`);
  await page.waitFor('!document.body.innerText.includes("Đang tải")', 30000).catch(() => {});
  await sleep(2000);
  const adminReports = await page.text();
  check('Admin: reports page loads report data', adminReports.includes('An Duyệt') || adminReports.includes('NoiDungBaoCaoBiMat'), await page.screenshot('09-admin-reports'));
  const reportTick = (name) => page.eval(`(() => {
    const card = [...document.querySelectorAll('li button')].find((node) => node.innerText.includes(${JSON.stringify(name)}));
    if (!card) return 'missing';
    const tick = [...card.querySelectorAll('span')].find((node) => node.innerText.trim() === 'Báo cáo');
    if (!tick) return 'no-tick';
    return tick.className.includes('bg-emerald-100') ? 'on' : 'off';
  })()`);
  await page.waitFor(`[...document.querySelectorAll('li button')].some((node) => node.innerText.includes('Chi Mới'))`, 15000).catch(() => {});
  const ticks = { approved: await reportTick('An Duyệt'), none: await reportTick('Chi Mới'), pending: await reportTick('Bình Chờ') };
  check(
    'Admin: report sent from the portal reaches Admin for the approved student only',
    ticks.approved === 'on' && ticks.none === 'off' && ticks.pending === 'off',
    JSON.stringify(ticks),
  );
}

async function preparePage(page) {
  await page.open();
  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Network.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  return page;
}

async function openIsolatedPage() {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`)).json();
  const browserSession = new Page(webSocketDebuggerUrl);
  await browserSession.open();
  const { browserContextId } = await browserSession.send('Target.createBrowserContext');
  const { targetId } = await browserSession.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const page = await preparePage(new Page(`ws://127.0.0.1:${CDP_PORT}/devtools/page/${targetId}`));
  page.dispose = async () => {
    await browserSession.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
    browserSession.ws.close();
  };
  return page;
}

mkdirSync(OUT, { recursive: true });
await loadRules();
await seed();
const functions = await startFunctions();
const vite = startVite(functions.address().port);
let browser;
let exitCode = 1;
try {
  await waitHttp(`${APP}/`);
  const profile = mkdtempSync(join(tmpdir(), 'gate1-smoke-profile-'));
  browser = spawn(browserPath(), [
    '--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--window-size=1280,900', 'about:blank',
  ], { stdio: 'ignore' });
  await waitHttp(`http://127.0.0.1:${CDP_PORT}/json/version`, 20000);
  const target = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const page = await preparePage(new Page(target.webSocketDebuggerUrl));
  const network = [];
  const responses = new Map();
  const consoleErrors = [];
  const captureConsole = (msg) => {
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
      consoleErrors.push(msg.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 300));
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(String(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text).slice(0, 300));
    }
  };
  const captureNetwork = (target) => async (msg) => {
    if (msg.method === 'Network.responseReceived' && msg.params.response.url.includes('/.netlify/functions/')) {
      responses.set(msg.params.requestId, { url: msg.params.response.url, status: msg.params.response.status });
    }
    if (msg.method === 'Network.loadingFinished' && responses.has(msg.params.requestId)) {
      const meta = responses.get(msg.params.requestId);
      try {
        const { body } = await target.send('Network.getResponseBody', { requestId: msg.params.requestId });
        network.push({ ...meta, body });
      } catch {
        // body evicted
      }
    }
  };
  page.listeners.push(captureConsole, captureNetwork(page));
  let active = page;
  try {
    await run(page);
    await page.goto('about:blank');
    const openDevice = async () => {
      if (active !== page) await active.dispose();
      active = await openIsolatedPage();
      active.listeners.push(captureConsole, captureNetwork(active));
      return active;
    };
    await runProject(openDevice, network);
    await active.dispose();
    active = await openIsolatedPage();
    active.listeners.push(captureConsole);
    await runAdmin(active);
  } catch (error) {
    check('Smoke run completed', false, error.message);
    try {
      await active.screenshot('99-failure');
    } catch {
      // ignore
    }
  }
  console.table(results);
  const failed = results.filter((row) => row.result !== 'PASS');
  if (failed.length && consoleErrors.length) {
    console.log('Last browser console errors:');
    consoleErrors.slice(-12).forEach((line) => console.log(`  ${line}`));
  }
  console.log(`${results.length - failed.length}/${results.length} browser checks passed. Screenshots: ${OUT}`);
  exitCode = failed.length ? 1 : 0;
} finally {
  functions.close();
  for (const child of [browser, vite]) {
    if (!child?.pid) continue;
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else child.kill('SIGTERM');
    } catch {
      // already gone
    }
  }
}
process.exit(exitCode);
