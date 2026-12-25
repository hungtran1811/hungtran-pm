import { beforeEach, describe, expect, it, vi } from 'vitest';

const drive = vi.hoisted(() => ({
  hydrateLessonHtml: vi.fn(async (lesson) => lesson),
}));

vi.mock('../config/firebase.js', () => ({ db: { __db: true } }));

vi.mock('firebase/firestore', () => ({
  collection: (...parts) => ({ path: parts.slice(1).join('/') }),
  deleteField: () => ({ __op: 'deleteField' }),
  doc: (...parts) => ({ path: parts.slice(1).join('/') }),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  onSnapshot: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  serverTimestamp: () => ({ __op: 'serverTimestamp' }),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  writeBatch: vi.fn(),
}));

vi.mock('./lessonHtmlDrive.service.js', () => drive);

const { getDoc, getDocs } = await import('firebase/firestore');
const {
  getProgramLesson,
  invalidateCurriculumProgramsCache,
  invalidateProgramLessonCache,
  listCurriculumPrograms,
  peekProgramLesson,
} = await import('./curriculum.service.js');

function programSnap() {
  return {
    exists: () => true,
    id: 'web-basic',
    data: () => ({ name: 'Web', lessonsStorage: 'subcollection', updatedAt: null }),
  };
}

function lessonSnap() {
  return {
    exists: () => true,
    id: 'lesson-1',
    data: () => ({
      title: 'HTML',
      sessionNumber: 1,
      contentFormat: 'html',
      lectureHtml: '<p>Xin chào</p>',
      exerciseHtml: '',
    }),
  };
}

beforeEach(() => {
  invalidateProgramLessonCache();
  invalidateCurriculumProgramsCache();
  getDoc.mockReset();
  getDocs.mockReset();
  drive.hydrateLessonHtml.mockClear();
  getDoc.mockImplementation(async (ref) => {
    if (ref.path === 'curriculumPrograms/web-basic') return programSnap();
    if (ref.path === 'curriculumPrograms/web-basic/lessons/lesson-1') return lessonSnap();
    return { exists: () => false };
  });
  getDocs.mockResolvedValue({
    docs: [{ id: 'web-basic', data: () => ({ name: 'Web' }) }],
  });
});

describe('curriculum lesson cache', () => {
  it('reuses a hydrated lesson and skips rereading the program when the doc id is known', async () => {
    const first = await getProgramLesson('web-basic', 'lesson-1', {
      parts: ['lecture'],
      programDocId: 'web-basic',
      revision: 1,
    });
    const programReadsAfterFirst = getDoc.mock.calls.filter(
      ([ref]) => ref.path === 'curriculumPrograms/web-basic',
    ).length;
    const second = await getProgramLesson('web-basic', 'lesson-1', {
      parts: ['lecture'],
      programDocId: 'web-basic',
      revision: 1,
    });

    expect(first.content).toContain('Xin chào');
    expect(second).toBe(first);
    expect(programReadsAfterFirst).toBe(0);
    expect(getDoc.mock.calls.filter(([ref]) => ref.path.endsWith('/lessons/lesson-1'))).toHaveLength(1);
    expect(peekProgramLesson('web-basic', 'lesson-1', {
      parts: ['lecture'],
      programDocId: 'web-basic',
      revision: 1,
    })).toBe(first);
  });

  it('bypasses cache when force is set', async () => {
    await getProgramLesson('web-basic', 'lesson-1', {
      parts: ['lecture'],
      programDocId: 'web-basic',
    });
    await getProgramLesson('web-basic', 'lesson-1', {
      parts: ['lecture'],
      programDocId: 'web-basic',
      force: true,
    });
    expect(getDoc.mock.calls.filter(([ref]) => ref.path.endsWith('/lessons/lesson-1'))).toHaveLength(2);
  });

  it('reuses the curriculum program list within the cache window', async () => {
    const first = await listCurriculumPrograms();
    const second = await listCurriculumPrograms();
    expect(first).toEqual(second);
    expect(getDocs).toHaveBeenCalledTimes(1);
  });
});
