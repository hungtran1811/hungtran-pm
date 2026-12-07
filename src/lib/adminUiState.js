const CLASSES_VIEW_KEY = 'admin:classes:view';
const DASHBOARD_CLASS_KEY = 'admin:dashboard:class';

const EMPTY_CLASSES_VIEW = { tab: 'active', subject: 'all', search: '' };

function readStorage(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value == null || value === '') sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // Phiên trình duyệt có thể chặn storage. Trang vẫn dùng state hiện tại.
  }
}

export function readClassesView() {
  const raw = readStorage(CLASSES_VIEW_KEY);
  if (!raw) return { ...EMPTY_CLASSES_VIEW };
  try {
    const data = JSON.parse(raw);
    const tab = data?.tab === 'archived' ? 'archived' : 'active';
    const subject = typeof data?.subject === 'string' && data.subject.trim()
      ? data.subject.trim().slice(0, 80)
      : 'all';
    const search = typeof data?.search === 'string' ? data.search.slice(0, 80) : '';
    return { tab, subject, search };
  } catch {
    return { ...EMPTY_CLASSES_VIEW };
  }
}

export function writeClassesView({ tab, subject, search }) {
  writeStorage(CLASSES_VIEW_KEY, JSON.stringify({
    tab: tab === 'archived' ? 'archived' : 'active',
    subject: String(subject || 'all').slice(0, 80),
    search: String(search || '').slice(0, 80),
  }));
}

export function readDashboardClass() {
  const value = readStorage(DASHBOARD_CLASS_KEY);
  return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}

export function writeDashboardClass(classCode) {
  writeStorage(DASHBOARD_CLASS_KEY, String(classCode || '').trim().slice(0, 80));
}

export function clearAdminUiMemory() {
  writeStorage(CLASSES_VIEW_KEY, '');
  writeStorage(DASHBOARD_CLASS_KEY, '');
}

export function classesListMessage({ loadError = '', tab = 'active', filteredByQuery = false } = {}) {
  if (loadError) {
    return {
      kind: 'error',
      title: 'Không tải được danh sách lớp',
      description: loadError,
    };
  }
  if (filteredByQuery) {
    return {
      kind: 'filter',
      title: 'Không có lớp khớp bộ lọc.',
      description: '',
    };
  }
  return {
    kind: 'empty',
    title: tab === 'archived' ? 'Chưa có lớp lưu trữ' : 'Chưa có lớp đang hoạt động',
    description: '',
  };
}

export function studentListTitle({ reviewOnly = false, searching = false } = {}) {
  if (reviewOnly) return 'Không còn đề xuất chờ duyệt';
  if (searching) return 'Không có học sinh khớp từ khóa.';
  return 'Chưa có học sinh';
}
