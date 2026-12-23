import http from 'node:http';
import { MockApiEngine } from './src/api/mockEngine.ts';

const PORT = Number(process.env.MOCK_API_PORT || 8000);
const engine = new MockApiEngine(false);

const server = http.createServer((req, res) => {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Idempotency-Key');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const query: Record<string, string | undefined> = {};
  parsedUrl.searchParams.forEach((v, k) => {
    query[k] = v;
  });

  if (req.method === 'POST' && parsedUrl.pathname === '/api/v1/__mock/reset') {
    engine.reset();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  const chunks: Buffer[] = [];
  req.on('data', (chunk: Buffer) => chunks.push(chunk));
  req.on('end', () => {
    const rawBuffer = Buffer.concat(chunks);
    const reqContentType = req.headers['content-type'] || '';
    let body: unknown = undefined;
    if (rawBuffer.length > 0 && reqContentType.includes('application/json')) {
      try {
        body = JSON.parse(rawBuffer.toString('utf-8'));
      } catch {
        body = undefined;
      }
    } else if (rawBuffer.length > 0 && reqContentType.includes('multipart/form-data')) {
      const boundaryMatch = /boundary=([^;]+)/i.exec(reqContentType);
      if (boundaryMatch) {
        const boundary = boundaryMatch[1].trim().replace(/^"|"$/g, '');
        const rawStr = rawBuffer.toString('utf-8');
        const parts = rawStr.split(`--${boundary}`);
        const formObj: Record<string, unknown> = {};
        for (const part of parts) {
          if (!part || part === '--' || part === '--\r\n') continue;
          const sepIdx = part.indexOf('\r\n\r\n');
          if (sepIdx === -1) continue;
          const headerBlock = part.slice(0, sepIdx);
          const valueBlock = part.slice(sepIdx + 4).replace(/\r\n$/, '');
          const nameMatch = /name="([^"]+)"/.exec(headerBlock);
          if (!nameMatch) continue;
          const fieldName = nameMatch[1];
          const filenameMatch = /filename="([^"]*)"/.exec(headerBlock);
          if (filenameMatch) {
            formObj[`${fieldName}_received`] = true;
            formObj[`${fieldName}_filename`] = filenameMatch[1] || 'audio.webm';
            formObj[`${fieldName}_size`] = Buffer.byteLength(valueBlock);
          } else {
            formObj[fieldName] = valueBlock;
          }
        }
        body = formObj;
      }
    }

    const headers: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      headers[k.toLowerCase()] = Array.isArray(v) ? v.join(',') : v;
    }

    const result = engine.handle({
      method: req.method || 'GET',
      path: parsedUrl.pathname,
      query,
      body,
      headers,
    });

    if (result.status === 204) {
      res.writeHead(204);
      res.end();
      return;
    }

    const contentType = result.contentType || 'application/json';
    const outHeaders: Record<string, string> = {
      'Content-Type': contentType,
      ...(result.headers || {}),
    };
    res.writeHead(result.status, outHeaders);
    res.end(
      contentType === 'application/json'
        ? JSON.stringify(result.body)
        : String(result.body ?? '')
    );
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-api] listening on http://127.0.0.1:${PORT}`);
});
