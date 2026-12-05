import { functionHandler } from './_lib/functionHttp.js';
import { recordAccessCodeAudit } from './_lib/accessAudit.js';

export const handler = functionHandler(
  'class-access-audit',
  (db, body) =>
    recordAccessCodeAudit(db, {
      classCode: body.classCode,
      studentAccessCode: body.studentAccessCode,
      email: body.email,
    }),
  { admin: true },
);
