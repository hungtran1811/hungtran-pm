const FOLDER = 'application/vnd.google-apps.folder';
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

function jsonResponse(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function unescapeQuery(value) {
  return String(value || '').replace(/\\'/g, "'").replace(/\\\\/g, '\\');
}

/**
 * Replaces fetch for Google OAuth and Drive with an in-memory mock, and
 * blocks every other non-local request so tests cannot reach real services.
 */
export function installMockDrive({ publicUploadBase }) {
  const realFetch = globalThis.fetch;
  const files = new Map();
  const sessions = new Map();
  const stats = { createdUploads: 0, uploadedFiles: 0, copies: 0, deletes: 0, blocked: 0 };
  let seq = 0;
  const newId = (prefix) => {
    seq += 1;
    return `${prefix}-${seq}`;
  };

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const method = String(init.method || 'GET').toUpperCase();
    if (url.hostname === 'oauth2.googleapis.com') {
      return jsonResponse(200, { access_token: 'mock-token', expires_in: 3600 });
    }
    if (url.hostname === 'www.googleapis.com') {
      const headers = new Headers(init.headers || {});
      if (url.pathname === '/upload/drive/v3/files' && method === 'POST') {
        const meta = JSON.parse(init.body || '{}');
        const sessionId = newId('upload');
        sessions.set(sessionId, {
          name: meta.name,
          parents: meta.parents || [],
          mimeType: headers.get('X-Upload-Content-Type') || 'application/octet-stream',
          declaredSize: Number(headers.get('X-Upload-Content-Length') || 0),
        });
        stats.createdUploads += 1;
        const origin = headers.get('Origin') || publicUploadBase;
        return new Response(null, {
          status: 200,
          headers: { Location: `${origin}/.netlify/functions/__mock-drive/upload/${sessionId}` },
        });
      }
      if (url.pathname === '/drive/v3/files' && method === 'GET') {
        const q = url.searchParams.get('q') || '';
        const parent = /'((?:\\'|[^'])+)' in parents/.exec(q)?.[1];
        const name = /name = '((?:\\'|[^'])+)'/.exec(q)?.[1];
        const found = [...files.values()].filter((file) => file.mimeType === FOLDER
          && !file.trashed
          && file.parents.includes(unescapeQuery(parent))
          && file.name === unescapeQuery(name));
        return jsonResponse(200, { files: found.slice(0, 1).map((file) => ({ id: file.id, name: file.name })) });
      }
      if (url.pathname === '/drive/v3/files' && method === 'POST') {
        const body = JSON.parse(init.body || '{}');
        const id = newId('folder');
        files.set(id, { id, name: body.name, mimeType: body.mimeType, parents: body.parents || [], size: 0, trashed: false });
        return jsonResponse(200, { id });
      }
      let match = /^\/drive\/v3\/files\/([^/]+)\/copy$/.exec(url.pathname);
      if (match && method === 'POST') {
        const source = files.get(decodeURIComponent(match[1]));
        if (!source) return jsonResponse(404, { error: { message: 'File not found' } });
        const body = JSON.parse(init.body || '{}');
        const id = newId('copy');
        files.set(id, { ...source, id, name: body.name || source.name, parents: body.parents || source.parents });
        stats.copies += 1;
        return jsonResponse(200, { id, name: body.name, parents: body.parents });
      }
      match = /^\/drive\/v3\/files\/([^/]+)\/permissions$/.exec(url.pathname);
      if (match) return jsonResponse(200, { id: 'mock-permission' });
      match = /^\/drive\/v3\/files\/([^/]+)$/.exec(url.pathname);
      if (match && method === 'GET') {
        const file = files.get(decodeURIComponent(match[1]));
        if (!file) return jsonResponse(404, { error: { message: 'File not found' } });
        if (url.searchParams.get('alt') === 'media') return new Response(file.content || '');
        return jsonResponse(200, {
          id: file.id,
          name: file.name,
          size: String(file.size),
          mimeType: file.mimeType,
          parents: file.parents,
          trashed: file.trashed,
        });
      }
      if (match && method === 'DELETE') {
        files.delete(decodeURIComponent(match[1]));
        stats.deletes += 1;
        return new Response(null, { status: 204 });
      }
      return jsonResponse(501, { error: { message: `Mock Drive does not handle ${method} ${url.pathname}` } });
    }
    if (LOCAL_HOSTS.has(url.hostname)) return realFetch(input, init);
    stats.blocked += 1;
    throw new Error(`Blocked outbound request in e2e mode: ${url.hostname}`);
  };

  async function handleUpload(req, res, url) {
    const match = /^\/(?:\.netlify\/functions\/)?__mock-drive\/upload\/([^/]+)$/.exec(url.pathname);
    if (!match) return false;
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (req.method === 'OPTIONS') {
      res.writeHead(204, cors);
      res.end();
      return true;
    }
    const session = sessions.get(match[1]);
    if (req.method !== 'PUT' || !session) {
      res.writeHead(404, { 'Content-Type': 'application/json', ...cors });
      res.end(JSON.stringify({ error: { message: 'Unknown upload session' } }));
      return true;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const size = Buffer.concat(chunks).length;
    const id = newId('file');
    files.set(id, { id, name: session.name, mimeType: session.mimeType, size, parents: session.parents, trashed: false });
    sessions.delete(match[1]);
    stats.uploadedFiles += 1;
    res.writeHead(200, { 'Content-Type': 'application/json', ...cors });
    res.end(JSON.stringify({ id, name: session.name, mimeType: session.mimeType, size: String(size) }));
    return true;
  }

  return { files, stats, handleUpload, restore: () => { globalThis.fetch = realFetch; } };
}
