import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({ sessions: {}, submissions: [] }));

vi.mock('../functions/_lib/appCheck.js', () => ({ requireAppCheck: vi.fn(async () => ({ ok: true })) }));
vi.mock('../functions/_lib/driveFolders.js', () => ({
  copyDriveFile: vi.fn(),
  deleteDriveFile: vi.fn(),
  findOrCreateClassFolder: vi.fn(),
  findOrCreateSchoolPackStudentFolder: vi.fn(),
  getDriveFile: vi.fn(),
}));
vi.mock('../functions/_lib/schoolPack.js', () => ({ copyLatestIntoSchoolPack: vi.fn() }));
vi.mock('../functions/_lib/firebaseAdmin.js', () => ({
  getAdminDb: () => ({
    collection: (name) => ({
      doc: (id) => ({
        get: async () => {
          const data = name === 'submissionUploadSessions' ? store.sessions[id] : undefined;
          return { id, exists: Boolean(data), data: () => data };
        },
        delete: async () => {},
      }),
      where: (_field, _op, value) => ({
        limit: () => ({
          get: async () => {
            const docs = store.submissions
              .filter((row) => row.driveFileId === value)
              .map((row) => ({ id: row.id, data: () => row }));
            return { empty: docs.length === 0, docs };
          },
        }),
      }),
    }),
  }),
}));

import { handler, replayPayload } from '../functions/drive-complete-submission.js';

function call(body) {
  return handler({
    httpMethod: 'POST',
    headers: { 'x-nf-client-connection-ip': `10.1.0.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  store.sessions = {};
  store.submissions = [
    {
      id: 'sub-victim',
      driveFileId: 'drive-victim',
      studentId: 'victim',
      classCode: 'WEB1',
      storedFileName: 'WEB1_NanNhan_B03.zip',
      originalFileName: 'bai-cua-nan-nhan.zip',
      attempt: 4,
    },
  ];
});

describe('drive-complete-submission replay', () => {
  it('confirms a replay without echoing stored submission metadata', async () => {
    const res = await call({ items: [{ uploadToken: 'forged-token', driveFileId: 'drive-victim' }] });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toEqual(replayPayload());
    for (const secret of ['sub-victim', 'NanNhan', 'nan-nhan', 'victim', '"attempt"']) {
      expect(res.body).not.toContain(secret);
    }
  });

  it('returns 404 for unknown driveFileIds and 400 for malformed input', async () => {
    const missing = await call({ items: [{ uploadToken: 't', driveFileId: 'drive-unknown' }] });
    expect(missing.statusCode).toBe(404);
    const malformed = await call({ items: [{ driveFileId: 'drive-victim' }] });
    expect(malformed.statusCode).toBe(400);
    expect(malformed.body).not.toContain('NanNhan');
  });
});
