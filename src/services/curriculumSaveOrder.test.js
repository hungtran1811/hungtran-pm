import { beforeEach, describe, expect, it, vi } from 'vitest';

const drive = vi.hoisted(() => ({
  deleteLessonHtmlFile: vi.fn(async () => true),
  uploadLessonHtmlPart: vi.fn(),
  hydrateLessonHtml: vi.fn(),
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

const { getDoc, getDocs, writeBatch } = await import('firebase/firestore');
const { saveProgramLessons } = await import('./curriculum.service.js');

const oldPointer = {
  driveFileId: 'old-file',
  fileName: 'L01-lecture.html',
  byteSize: 12,
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const lesson = {
  id: 'lesson-1',
  sessionNumber: 1,
  title: 'Buổi 1',
  contentFormat: 'html',
  content: '<p>Xin chào</p>',
  exercise: '',
  lectureHtmlDrive: oldPointer,
  exerciseHtmlDrive: null,
  exerciseVisible: true,
  archived: false,
  bannerImage: null,
  coverImage: null,
  images: [],
};

beforeEach(() => {
  drive.deleteLessonHtmlFile.mockReset();
  drive.deleteLessonHtmlFile.mockResolvedValue(true);
  drive.uploadLessonHtmlPart.mockReset();
  getDoc.mockReset();
  getDocs.mockReset();
  writeBatch.mockReset();
  getDoc.mockResolvedValue({
    exists: () => true,
    id: 'prog-1',
    data: () => ({ lessonsStorage: 'subcollection' }),
  });
  getDocs.mockResolvedValue({ docs: [], empty: true });
});

describe('saveProgramLessons cleanup order', () => {
  it('deletes a replaced HTML file only after commit and a fresh pointer check', async () => {
    const events = [];
    const batch = {
      set: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
      commit: vi.fn(async () => {
        events.push('commit');
      }),
    };
    writeBatch.mockReturnValue(batch);
    drive.deleteLessonHtmlFile.mockImplementation(async () => {
      events.push('delete');
      return true;
    });

    const result = await saveProgramLessons('prog-1', [lesson]);
    expect(drive.uploadLessonHtmlPart).not.toHaveBeenCalled();
    expect(events).toEqual(['commit', 'delete']);
    expect(result.cleanupPending).toEqual([]);
  });

  it('keeps the old file when commit fails', async () => {
    writeBatch.mockReturnValue({
      set: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
      commit: vi.fn(async () => {
        throw new Error('commit-timeout');
      }),
    });
    await expect(saveProgramLessons('prog-1', [lesson])).rejects.toThrow('commit-timeout');
    expect(drive.deleteLessonHtmlFile).not.toHaveBeenCalled();
  });

  it('reports cleanup as pending when the fresh read or delete fails', async () => {
    writeBatch.mockReturnValue({
      set: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
      commit: vi.fn(async () => {}),
    });
    getDocs
      .mockResolvedValueOnce({ docs: [], empty: true })
      .mockRejectedValueOnce(new Error('read-timeout'));
    const ambiguous = await saveProgramLessons('prog-1', [lesson]);
    expect(ambiguous.cleanupPending).toEqual(['old-file']);
    expect(drive.deleteLessonHtmlFile).not.toHaveBeenCalled();

    getDocs.mockResolvedValue({ docs: [], empty: true });
    drive.deleteLessonHtmlFile.mockResolvedValue(false);
    const failedDelete = await saveProgramLessons('prog-1', [lesson]);
    expect(failedDelete.cleanupPending).toEqual(['old-file']);
  });
});
