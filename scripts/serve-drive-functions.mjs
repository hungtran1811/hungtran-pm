import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { handler as createUploadSession } from '../netlify/functions/drive-create-upload-session.js';
import { handler as completeSubmission } from '../netlify/functions/drive-complete-submission.js';
import { handler as listMySubmissions } from '../netlify/functions/drive-list-my-submissions.js';
import { handler as createMaterialSession } from '../netlify/functions/drive-create-material-session.js';
import { handler as completeMaterial } from '../netlify/functions/drive-complete-material.js';
import { handler as driveHealth } from '../netlify/functions/drive-health.js';
import { handler as createLessonHtmlSession } from '../netlify/functions/drive-create-lesson-html-session.js';
import { handler as completeLessonHtml } from '../netlify/functions/drive-complete-lesson-html.js';
import { handler as getLessonHtml } from '../netlify/functions/drive-get-lesson-html.js';
import { handler as deleteLessonHtml } from '../netlify/functions/drive-delete-lesson-html.js';
import { handler as classResolve } from '../netlify/functions/class-resolve.js';
import { handler as classRoster } from '../netlify/functions/class-roster.js';
import { handler as classAccessAudit } from '../netlify/functions/class-access-audit.js';
import { handler as classContext } from '../netlify/functions/class-context.js';
import { handler as studentWorkspace } from '../netlify/functions/student-workspace.js';
import { handler as studentAction } from '../netlify/functions/student-action.js';

const FUNCTIONS = {
  'drive-create-upload-session': createUploadSession,
  'drive-complete-submission': completeSubmission,
  'drive-list-my-submissions': listMySubmissions,
  'drive-create-material-session': createMaterialSession,
  'drive-complete-material': completeMaterial,
  'drive-health': driveHealth,
  'drive-create-lesson-html-session': createLessonHtmlSession,
  'drive-complete-lesson-html': completeLessonHtml,
  'drive-get-lesson-html': getLessonHtml,
  'drive-delete-lesson-html': deleteLessonHtml,
  'class-resolve': classResolve,
  'class-roster': classRoster,
  'class-access-audit': classAccessAudit,
  'class-context': classContext,
  'student-workspace': studentWorkspace,
  'student-action': studentAction,
};

export const functionHandlers = new Map(
  Object.entries(FUNCTIONS).flatMap(([name, fn]) => [
    [`/${name}`, fn],
    [`/.netlify/functions/${name}`, fn],
  ]),
);

function toEvent(req, body) {
  const headers = {};
  for (const [key, value] of Object.entries(req.headers)) {
    headers[key] = Array.isArray(value) ? value.join(',') : value || '';
  }
  return {
    httpMethod: req.method,
    headers,
    body,
    isBase64Encoded: false,
  };
}

/** extraRoute(req, res, url) returns true when it answered the request itself. */
export function startFunctionsServer({ port = Number(process.env.FUNCTIONS_PORT || 8888), extraRoute } = {}) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (extraRoute && (await extraRoute(req, res, url))) return;
    const handler = functionHandlers.get(url.pathname);
    if (!handler) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');

    try {
      const result = await handler(toEvent(req, body));
      res.writeHead(result.statusCode || 200, result.headers || {});
      res.end(result.body || '');
    } catch (error) {
      console.error('[serve-drive-functions]', error);
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Máy chủ nộp bài đang lỗi.' }));
    }
  });
  server.listen(port, () => {
    console.log(`Drive functions ready on http://localhost:${port}`);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startFunctionsServer();
}
