// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import {
  classesListMessage,
  clearAdminUiMemory,
  readClassesView,
  readDashboardClass,
  studentListTitle,
  writeClassesView,
  writeDashboardClass,
} from './adminUiState.js';

afterEach(() => {
  sessionStorage.clear();
});

describe('admin UI session memory', () => {
  it('restores the class tab, subject and search', () => {
    writeClassesView({ tab: 'archived', subject: 'web', search: 'GA' });
    expect(readClassesView()).toEqual({ tab: 'archived', subject: 'web', search: 'GA' });
  });

  it('ignores a broken saved view', () => {
    sessionStorage.setItem('admin:classes:view', '{');
    expect(readClassesView()).toEqual({ tab: 'active', subject: 'all', search: '' });
  });

  it('remembers the dashboard class and clears both keys on logout', () => {
    writeDashboardClass('DEMO-WEB');
    writeClassesView({ tab: 'active', subject: 'all', search: 'py' });
    expect(readDashboardClass()).toBe('DEMO-WEB');
    clearAdminUiMemory();
    expect(readDashboardClass()).toBe('');
    expect(readClassesView().search).toBe('');
  });
});

describe('empty and error copy', () => {
  it('does not call a filtered list an empty class list', () => {
    expect(classesListMessage({ filteredByQuery: true }).title).toBe('Không có lớp khớp bộ lọc.');
  });

  it('shows the load error instead of an empty class list', () => {
    const message = classesListMessage({ loadError: 'Mất kết nối tới máy chủ. Vui lòng thử lại.' });
    expect(message.kind).toBe('error');
    expect(message.title).toBe('Không tải được danh sách lớp');
    expect(message.description).toContain('Mất kết nối');
  });

  it('does not call a student search miss an empty roster', () => {
    expect(studentListTitle({ searching: true })).toBe('Không có học sinh khớp từ khóa.');
    expect(studentListTitle()).toBe('Chưa có học sinh');
  });
});
