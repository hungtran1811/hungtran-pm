import { FUNCTIONS_BASE } from '../config/submissionConfig.js';
import { auth } from '../config/firebase.js';
import { appCheckHeaders } from '../config/appCheck.js';

function functionsUrl(name) {
  const base = (import.meta.env.VITE_NETLIFY_FUNCTIONS_BASE || FUNCTIONS_BASE).replace(/\/$/, '');
  return `${base}/${name}`;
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
    throw new Error('Không kết nối được máy chủ. Chạy npm run dev:functions rồi tải lại trang.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || 'Không xử lý được yêu cầu.');
    error.status = response.status;
    throw error;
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
