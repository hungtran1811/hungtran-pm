import { describe, expect, it } from 'vitest';
import { listPublicRoster } from './classRoster.js';

function fakeDb({ classes = [], students = [] } = {}) {
  const ops = [];
  const db = {
    ops,
    collection(name) {
      const api = {
        doc(id) {
          return {
            async get() {
              ops.push({ op: 'doc', name, id });
              const row = classes.find((item) => item.id === id);
              return {
                exists: Boolean(row),
                id,
                data: () => row?.data || {},
              };
            },
          };
        },
        where() {
          return api;
        },
        async get() {
          ops.push({ op: 'collection', name });
          if (name === 'students') {
            return {
              docs: students.map((item) => ({
                id: item.id,
                data: () => item.data,
              })),
            };
          }
          return {
            docs: classes.map((item) => ({
              id: item.id,
              data: () => item.data,
            })),
          };
        },
      };
      return api;
    },
  };
  return db;
}

describe('listPublicRoster lookup', () => {
  it('reads the exact class document and does not scan the collection', async () => {
    const db = fakeDb({
      classes: [{ id: 'WEB-1', data: { classCode: 'WEB-1', status: 'active', hidden: false } }],
      students: [{ id: 's1', data: { fullName: 'An', active: true } }],
    });
    const result = await listPublicRoster(db, 'WEB-1');
    expect(result.ok).toBe(true);
    expect(result.body.students.map((student) => student.fullName)).toEqual(['An']);
    expect(db.ops.filter((op) => op.name === 'classes' && op.op === 'collection')).toEqual([]);
    expect(db.ops.filter((op) => op.op === 'doc')).toHaveLength(1);
  });

  it('falls back to one collection scan when neither id spelling is a document id', async () => {
    const db = fakeDb({
      classes: [{ id: 'Web-1', data: { classCode: 'Web-1', status: 'active', hidden: false } }],
      students: [],
    });
    const result = await listPublicRoster(db, 'web-1');
    expect(result.ok).toBe(true);
    expect(result.body.classCode).toBe('Web-1');
    const classOps = db.ops.filter((op) => op.name === 'classes');
    expect(classOps.map((op) => op.op)).toEqual(['doc', 'doc', 'collection']);
  });
});
