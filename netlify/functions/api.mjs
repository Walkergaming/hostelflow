import { getStore } from '@netlify/blobs';
import { createInitialDb } from '../../server/seedData.mjs';
import { CORS_HEADERS, MIME_TYPES, handleApiRequest } from '../../server/apiCore.mjs';

const DB_STORE_NAME = 'hostelflow-db';
const UPLOADS_STORE_NAME = 'hostelflow-uploads';
const DB_KEY = 'db';
const MAX_CAS_RETRIES = 6;

function getDbStore() {
  return getStore({ name: DB_STORE_NAME, consistency: 'strong' });
}

function getUploadsStore() {
  return getStore({ name: UPLOADS_STORE_NAME, consistency: 'strong' });
}

async function readDbEntry() {
  const store = getDbStore();
  const entry = await store.getWithMetadata(DB_KEY, { type: 'json' });
  if (entry && entry.data) {
    return { db: entry.data, etag: entry.etag, exists: true };
  }
  const initial = createInitialDb();
  const created = await store.setJSON(DB_KEY, initial, { onlyIfNew: true });
  if (created.modified) {
    return { db: initial, etag: created.etag, exists: true };
  }
  // Concurrent cold start created it first; fetch the newly created record
  const fresh = await store.getWithMetadata(DB_KEY, { type: 'json' });
  return {
    db: fresh?.data || createInitialDb(),
    etag: fresh?.etag,
    exists: !!fresh?.data,
  };
}

const blobsStorage = {
  async readDb() {
    const { db } = await readDbEntry();
    return db;
  },

  async mutateDb(mutator) {
    const store = getDbStore();
    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
      const { db, etag } = await readDbEntry();
      const result = await mutator(db);
      if (result?.commit === false) {
        return result?.payload ?? { status: 200, body: { ok: true } };
      }

      const writeRes = etag
        ? await store.setJSON(DB_KEY, db, { onlyIfMatch: etag })
        : await store.setJSON(DB_KEY, db, { onlyIfNew: true });

      if (writeRes.modified) {
        return result?.payload ?? { status: 200, body: { ok: true } };
      }
    }
    return {
      status: 409,
      body: { success: false, message: 'Server sedang sibuk memproses permintaan lain, silakan coba lagi.' },
    };
  },

  async saveUpload({ filename, contentType, buffer }) {
    const store = getUploadsStore();
    const blob = new Blob([buffer], { type: contentType });
    await store.set(filename, blob, { metadata: { contentType } });
    return `/uploads/${filename}`;
  },

  async readUpload(safeName) {
    const store = getUploadsStore();
    const entry = await store.getWithMetadata(safeName, { type: 'arrayBuffer' });
    if (!entry || !entry.data) return null;
    const ext = `.${safeName.split('.').pop()?.toLowerCase() || ''}`;
    return {
      buffer: Buffer.from(entry.data),
      contentType: entry.metadata?.contentType || MIME_TYPES[ext] || 'application/octet-stream',
    };
  },
};

export default async function handler(req) {
  try {
    const url = new URL(req.url);
    const result = await handleApiRequest({
      method: req.method,
      pathname: url.pathname,
      searchParams: url.searchParams,
      readBodyJson: async () => {
        const text = await req.text();
        if (text.length > 8 * 1024 * 1024) {
          throw new Error('Payload too large');
        }
        return text ? JSON.parse(text) : {};
      },
      storage: blobsStorage,
    });

    if (!result) {
      return new Response(JSON.stringify({ error: 'Endpoint tidak ditemukan' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS },
      });
    }

    if (result.status === 204) {
      return new Response(null, { status: 204, headers: result.headers });
    }

    if (result.isBinary) {
      return new Response(result.body, {
        status: result.status,
        headers: result.headers,
      });
    }

    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: result.headers,
    });
  } catch (err) {
    console.error('[HostelFlow Netlify API Error]', err);
    return new Response(JSON.stringify({ success: false, message: 'Terjadi kesalahan pada server.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS },
    });
  }
}
