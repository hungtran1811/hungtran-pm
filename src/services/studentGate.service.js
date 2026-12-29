import { FUNCTIONS_BASE } from '../config/submissionConfig.js';
import { auth } from '../config/firebase.js';
import { appCheckHeaders } from '../config/appCheck.js';

function functionsUrl(name) {
  const base = (import.meta.env.VITE_NETLIFY_FUNCTIONS_BASE || FUNCTIONS_BASE).replace(/\/$/, '');
  return `${base}/${name}`;
}

export class GateError extends Error {
  constructor(message, { status = 0, code = '', retryAfter = 0 } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

function retryAfterSeconds(response, payload) {
  const fromBody = Number(payload?.retryAfter);
  if (Number.isFinite(fromBody) && fromBody > 0) return fromBody;
  const fromHeader = Number(response.headers?.get?.('Retry-After'));
  return Number.isFinite(fromHeader) && fromHeader > 0 ? fromHeader : 0;
}

async function postGate(name, body, { admin = false } = {}) {
  const headers = { 'Content-Type': 'application/json', ...(await appCheckHeaders()) };
  if (admin) {
    const token = await auth.currentUser?.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let response;
  try {
    response = await fetch(functionsUrl(name), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch {
    throw new GateError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', { code: 'NETWORK' });
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const retryAfter = response.status === 429 ? retryAfterSeconds(response, payload) : 0;
    const message = response.status === 429 && retryAfter
      ? `Máy chủ đang bận. Thử lại sau khoảng ${Math.ceil(retryAfter)} giây.`
      : payload.error || 'Không xử lý được yêu cầu.';
    throw new GateError(message, { status: response.status, code: payload.code || '', retryAfter });
  }
  return payload;
}

export function resolveClassCode(input) {
  return postGate('class-resolve', { input });
}

export function fetchClassRoster(classCode) {
  return postGate('class-roster', { classCode });
}

export function fetchClassContext(classCode) {
  return postGate('class-context', { classCode });
}

export function fetchStudentWorkspace(classCode, studentId) {
  return postGate('student-workspace', { classCode, studentId });
}

export function postStudentAction(body) {
  return postGate('student-action', body);
}

export function auditClassAccessCode({ classCode, studentAccessCode }) {
  return postGate('class-access-audit', { classCode, studentAccessCode }, { admin: true });
}
