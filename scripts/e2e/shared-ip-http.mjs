import { E2E } from './env.mjs';

/**
 * Real HTTP run against the local functions server and the Firestore
 * emulator. Every request carries the same client IP header, like a class
 * behind one school router. This is a fixture load test, not a field test.
 */
const BASE = `http://${E2E.host}:${E2E.functionsPort}`;

async function post(name, body, ip) {
  const started = performance.now();
  const res = await fetch(`${BASE}/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-nf-client-connection-ip': ip },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { name, status: res.status, json, ms: performance.now() - started };
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]);
}

async function runClass(size) {
  const ip = `198.51.100.${size}`;
  const students = Array.from({ length: size }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { id: `stuA${n}`, name: `Học sinh ${n}` };
  });
  const results = [];
  const entry = await Promise.all(students.map(async (student) => {
    const steps = [];
    steps.push(await post('class-resolve', { input: 'WEBA1' }, ip));
    steps.push(await post('class-context', { classCode: 'E2E-WEB-A' }, ip));
    steps.push(await post('class-roster', { classCode: 'E2E-WEB-A' }, ip));
    steps.push(await post('student-workspace', { classCode: 'E2E-WEB-A', studentId: student.id }, ip));
    return steps;
  }));
  results.push(...entry.flat());
  const activity = await Promise.all(students.map(async (student) => {
    const base = { classCode: 'E2E-WEB-A', studentId: student.id, studentName: student.name };
    const steps = [];
    steps.push(await post('student-action', { ...base, action: 'record-lesson', form: { lessonId: 'web-l1' } }, ip));
    steps.push(await post('student-action', { ...base, action: 'record-lesson', form: { lessonId: 'web-l2' } }, ip));
    steps.push(await post('student-workspace', { classCode: 'E2E-WEB-A', studentId: student.id }, ip));
    steps.push(await post('student-workspace', { classCode: 'E2E-WEB-A', studentId: student.id }, ip));
    return steps;
  }));
  results.push(...activity.flat());
  const statuses = {};
  for (const row of results) statuses[row.status] = (statuses[row.status] || 0) + 1;
  const roster = entry[0][2].json.students || [];
  return {
    students: size,
    requests: results.length,
    statuses,
    rateLimited: results.filter((row) => row.status === 429).length,
    serverErrors: results.filter((row) => row.status >= 500).length,
    p50ms: percentile(results.map((row) => row.ms), 50),
    p95ms: percentile(results.map((row) => row.ms), 95),
    rosterSize: roster.length,
    rosterKeys: Object.keys(roster[0] || {}),
  };
}

const summary = [];
for (const size of [2, 5, 10, 20]) summary.push(await runClass(size));

const ip = '198.51.100.200';
const report = {
  action: 'submit-report',
  operationId: 'e2e-shared-ip-0001',
  classCode: 'E2E-FINAL-B',
  studentId: 'stuB1',
  studentName: 'Bình An',
  form: {
    lessonKey: 'L03',
    progressPercent: 60,
    stage: 'Xây dựng sản phẩm',
    status: 'Đang làm',
    doneToday: '- Làm trang thanh toán\n- Sửa lỗi giỏ hàng\n- Viết hướng dẫn',
    nextGoal: '- Kiểm thử\n- Đăng nhập\n- Trang quản trị',
    difficulties: '',
    github: '',
    canva: '',
    slides: '',
    other: '',
  },
};
const [first, second] = await Promise.all([post('student-action', report, ip), post('student-action', report, ip)]);
const replay = await post('student-action', report, ip);

console.log(JSON.stringify({
  sharedIp: summary,
  reportIdempotency: {
    concurrent: [first.status, second.status],
    replayFlags: [first.json.replay, second.json.replay, replay.json.replay],
    retryStatus: replay.status,
  },
}, null, 2));
