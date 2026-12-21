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
    const rawBody = Buffer.concat(chunks).toString('utf-8');
    let body: unknown = undefined;
    if (rawBody.length > 0 && (req.headers['content-type'] || '').includes('application/json')) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = undefined;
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
