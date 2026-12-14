import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInitialDb } from './seedData.mjs';
import { CORS_HEADERS, MIME_TYPES, handleApiRequest } from './apiCore.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 3001);

// Serial write queue so concurrent mutations never collide or corrupt db.json
let writeQueue = Promise.resolve();

async function ensureDirs() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function readDb() {
  await ensureDirs();
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    const initial = createInitialDb();
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

function mutateDb(mutator) {
  const run = writeQueue.then(async () => {
    const db = await readDb();
    const result = await mutator(db);
    if (result?.commit !== false) {
      const tmpFile = `${DB_FILE}.${Date.now()}.tmp`;
      await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf8');
      await fs.rename(tmpFile, DB_FILE);
    }
    return result?.payload ?? { status: 200, body: { ok: true } };
  });
  writeQueue = run.catch(() => {});
  return run;
}

const fsStorage = {
  readDb,
  mutateDb,
  async saveUpload({ filename, buffer }) {
    await ensureDirs();
    await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);
    return `/uploads/${filename}`;
  },
  async readUpload(safeName) {
    const filePath = path.join(UPLOADS_DIR, safeName);
    try {
      const buffer = await fs.readFile(filePath);
      const ext = path.extname(safeName).toLowerCase();
      return { buffer, contentType: MIME_TYPES[ext] || 'application/octet-stream' };
    } catch {
      return null;
    }
  },
};

function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...CORS_HEADERS,
    ...headers,
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) {
      throw new Error('Payload too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  try {
    if (!req.url) return sendJson(res, 404, { error: 'Not found' });
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = url.pathname;

    const apiResult = await handleApiRequest({
      method: req.method || 'GET',
      pathname,
      searchParams: url.searchParams,
      readBodyJson: () => readBody(req),
      storage: fsStorage,
    });

    if (apiResult) {
      if (apiResult.isBinary) {
        res.writeHead(apiResult.status, apiResult.headers);
        res.end(apiResult.body);
      } else {
        res.writeHead(apiResult.status, apiResult.headers);
        res.end(apiResult.status === 204 ? '' : JSON.stringify(apiResult.body));
      }
      return;
    }

    // Fallback: serve built frontend dist/ if available (for single-server production run)
    if (req.method === 'GET' && !pathname.startsWith('/api/')) {
      const requested = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const fullPath = path.join(DIST_DIR, requested);
      try {
        const buf = await fs.readFile(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(buf);
        return;
      } catch {
        try {
          const indexHtml = await fs.readFile(path.join(DIST_DIR, 'index.html'));
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(indexHtml);
          return;
        } catch {
          // dist not built yet
        }
      }
    }

    sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
  } catch (err) {
    console.error('[HostelFlow Backend Error]', err);
    sendJson(res, 500, { success: false, message: 'Terjadi kesalahan pada server.' });
  }
});

server.listen(PORT, () => {
  console.log(`[HostelFlow Backend] API & Uploads server running at http://localhost:${PORT}`);
});
