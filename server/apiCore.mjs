import path from 'node:path';

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
};

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const AVATAR_PALETTE = [
  '#6C63FF', '#FF6B6B', '#4ECDC4', '#F59E0B',
  '#10B981', '#EC4899', '#3B82F6', '#8B5CF6',
];

function getCurrentMonthKey() {
  return new Date().toISOString().slice(0, 7);
}

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `HST-${suffix}`;
}

export function sanitizeUser(u) {
  const { passwordHash: _ignored, ...safe } = u;
  return safe;
}

export function sanitizeDbForClient(db) {
  return {
    users: (db.users || []).map(sanitizeUser),
    groups: db.groups || [],
    transactions: db.transactions || [],
    personalTransactions: db.personalTransactions || [],
    contributions: db.contributions || [],
    inventoryItems: db.inventoryItems || [],
    budgets: db.budgets || [],
  };
}

function jsonResponse(status, body) {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
    body,
    isBinary: false,
  };
}

/**
 * Normalize incoming pathname across local Node server and Netlify Function redirects
 */
export function normalizeApiPathname(rawPathname) {
  let pathname = rawPathname || '/';
  const fnPrefix = '/.netlify/functions/api';
  if (pathname.startsWith(fnPrefix)) {
    const rest = pathname.slice(fnPrefix.length) || '/';
    if (rest.startsWith('/uploads/') || rest.startsWith('/api/')) {
      pathname = rest;
    } else {
      pathname = `/api${rest.startsWith('/') ? rest : `/${rest}`}`;
    }
  }
  return pathname;
}

export function isUserGroupAdmin(user, group) {
  if (!user || !group) return false;
  if (group.adminId) return group.adminId === user.id;
  return user.role === 'admin';
}

/**
 * Shared API router for both local Node HTTP server and Netlify Functions.
 * storage: { readDb, mutateDb, saveUpload, readUpload }
 */
export async function handleApiRequest({ method, pathname: rawPathname, searchParams, readBodyJson, storage }) {
  const pathname = normalizeApiPathname(rawPathname);

  if (method === 'OPTIONS') {
    return jsonResponse(204, {});
  }

  // Serve uploaded invoice images
  if (method === 'GET' && pathname.startsWith('/uploads/')) {
    const safeName = path.basename(pathname);
    const file = await storage.readUpload(safeName);
    if (!file) {
      return jsonResponse(404, { error: 'File tidak ditemukan' });
    }
    const ext = path.extname(safeName).toLowerCase();
    return {
      status: 200,
      headers: {
        'Content-Type': file.contentType || MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000',
        ...CORS_HEADERS,
      },
      body: file.buffer,
      isBinary: true,
    };
  }

  // Health check
  if (method === 'GET' && pathname === '/api/health') {
    return jsonResponse(200, { ok: true, timestamp: new Date().toISOString() });
  }

  // Full sanitized state
  if (method === 'GET' && pathname === '/api/state') {
    const db = await storage.readDb();
    return jsonResponse(200, sanitizeDbForClient(db));
  }

  // Upload invoice image (base64 dataUrl -> /uploads/<file>)
  if (method === 'POST' && pathname === '/api/uploads') {
    const body = await readBodyJson();
    const dataUrl = String(body.dataUrl || '');
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
      return jsonResponse(400, { success: false, message: 'Format gambar tidak valid.' });
    }
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const filename = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const buffer = Buffer.from(match[2], 'base64');
    const url = await storage.saveUpload({
      filename,
      contentType: MIME_TYPES[`.${ext}`] || 'image/jpeg',
      buffer,
    });
    return jsonResponse(200, { success: true, url });
  }

  // Auth: Login
  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readBodyJson();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const db = await storage.readDb();
    const user = db.users.find(u => u.email.toLowerCase() === email);
    if (!user) return jsonResponse(401, { success: false, message: 'Email tidak ditemukan.' });
    if (user.passwordHash !== password) return jsonResponse(401, { success: false, message: 'Password salah.' });
    return jsonResponse(200, { success: true, user: sanitizeUser(user) });
  }

  // Auth: Register
  if (method === 'POST' && pathname === '/api/auth/register') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const cleanName = String(body.name || '').trim();
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      const cleanRoom = String(body.roomNumber || '').trim();
      const password = String(body.password || '');

      if (!cleanName) return { commit: false, payload: { status: 400, body: { success: false, message: 'Nama lengkap wajib diisi.' } } };
      if (!cleanEmail || !cleanEmail.includes('@')) return { commit: false, payload: { status: 400, body: { success: false, message: 'Format email tidak valid.' } } };
      if (db.users.some(u => u.email.toLowerCase() === cleanEmail)) {
        return { commit: false, payload: { status: 409, body: { success: false, message: 'Email sudah terdaftar. Silakan gunakan email lain atau masuk.' } } };
      }
      if (password.length < 4) return { commit: false, payload: { status: 400, body: { success: false, message: 'Password minimal 4 karakter.' } } };
      if (!cleanRoom) return { commit: false, payload: { status: 400, body: { success: false, message: 'Nomor kamar wajib diisi.' } } };

      const isFirstUser = db.users.length === 0;
      const newUserId = `u${Date.now()}`;
      const newUser = {
        id: newUserId,
        name: cleanName,
        email: cleanEmail,
        passwordHash: password,
        role: isFirstUser ? 'admin' : 'member',
        avatarColor: AVATAR_PALETTE[db.users.length % AVATAR_PALETTE.length],
        roomNumber: cleanRoom,
        joinDate: new Date().toISOString().slice(0, 10),
        phone: body.phone ? String(body.phone).trim() : undefined,
      };

      const currentMonth = getCurrentMonthKey();
      let targetGroupId = '';
      if (body.groupMode === 'join') {
        const code = String(body.inviteCode || '').trim().toUpperCase();
        if (!code) return { commit: false, payload: { status: 400, body: { success: false, message: 'Masukkan kode undangan grup hostel.' } } };
        const group = db.groups.find(g => g.inviteCode.toUpperCase() === code);
        if (!group) return { commit: false, payload: { status: 404, body: { success: false, message: `Kode undangan "${code}" tidak ditemukan.` } } };
        group.memberIds.push(newUserId);
        db.contributions.push({
          id: `c-${group.id}-${newUserId}-${currentMonth}`,
          userId: newUserId,
          groupId: group.id,
          month: currentMonth,
          amount: group.monthlyDue,
          currency: group.currency,
          paidAt: '',
          status: 'pending',
        });
        targetGroupId = group.id;
      } else {
        const groupName = String(body.newGroupName || '').trim();
        if (!groupName) return { commit: false, payload: { status: 400, body: { success: false, message: 'Nama grup hostel baru wajib diisi.' } } };
        const groupCurrency = body.newGroupCurrency === 'MYR' ? 'MYR' : 'IDR';
        const monthlyDue = Number(body.newGroupMonthlyDue || 0);
        if (!Number.isFinite(monthlyDue) || monthlyDue <= 0) {
          return { commit: false, payload: { status: 400, body: { success: false, message: 'Nominal iuran bulanan harus lebih dari 0.' } } };
        }
        let customCode = String(body.newGroupInviteCode || '').trim().toUpperCase();
        if (!customCode) {
          do {
            customCode = generateInviteCode();
          } while (db.groups.some(g => g.inviteCode.toUpperCase() === customCode));
        } else if (db.groups.some(g => g.inviteCode.toUpperCase() === customCode)) {
          return { commit: false, payload: { status: 409, body: { success: false, message: `Kode undangan "${customCode}" sudah dipakai grup lain.` } } };
        }
        const newGroupId = `g-${Date.now()}`;
        db.groups.push({
          id: newGroupId,
          name: groupName,
          currency: groupCurrency,
          adminId: newUserId,
          treasurerId: newUserId,
          memberIds: [newUserId],
          monthlyDue,
          exchangeRate: Number(body.newGroupExchangeRate || 3545),
          inviteCode: customCode,
        });
        db.contributions.push({
          id: `c-${newGroupId}-${newUserId}-${currentMonth}`,
          userId: newUserId,
          groupId: newGroupId,
          month: currentMonth,
          amount: monthlyDue,
          currency: groupCurrency,
          paidAt: '',
          status: 'pending',
        });
        targetGroupId = newGroupId;
      }

      db.users.push(newUser);
      return {
        commit: true,
        payload: {
          status: 200,
          body: { success: true, user: sanitizeUser(newUser), groupId: targetGroupId, state: sanitizeDbForClient(db) },
        },
      };
    });
    return jsonResponse(out.status, out.body);
  }

  // Auth: Change password
  if (method === 'POST' && pathname === '/api/auth/change-password') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const user = db.users.find(u => u.id === body.userId);
      if (!user) return { commit: false, payload: { status: 404, body: { success: false, message: 'User tidak ditemukan.' } } };
      if (user.passwordHash !== body.oldPassword) {
        return { commit: false, payload: { status: 400, body: { success: false, message: 'Password lama tidak sesuai.' } } };
      }
      if (String(body.newPassword || '').trim().length < 4) {
        return { commit: false, payload: { status: 400, body: { success: false, message: 'Password baru minimal 4 karakter.' } } };
      }
      user.passwordHash = String(body.newPassword);
      return { commit: true, payload: { status: 200, body: { success: true, message: 'Password berhasil diperbarui.' } } };
    });
    return jsonResponse(out.status, out.body);
  }

  // Groups: Create
  if (method === 'POST' && pathname === '/api/groups') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const user = db.users.find(u => u.id === body.userId);
      if (!user) return { commit: false, payload: { status: 401, body: { success: false, message: 'Belum login.' } } };
      const cleanName = String(body.name || '').trim();
      if (!cleanName) return { commit: false, payload: { status: 400, body: { success: false, message: 'Nama grup wajib diisi.' } } };
      const monthlyDue = Number(body.monthlyDue || 0);
      if (!Number.isFinite(monthlyDue) || monthlyDue <= 0) {
        return { commit: false, payload: { status: 400, body: { success: false, message: 'Iuran bulanan harus lebih dari 0.' } } };
      }
      let code = String(body.inviteCode || '').trim().toUpperCase();
      if (!code) {
        do {
          code = generateInviteCode();
        } while (db.groups.some(g => g.inviteCode.toUpperCase() === code));
      } else if (db.groups.some(g => g.inviteCode.toUpperCase() === code)) {
        return { commit: false, payload: { status: 409, body: { success: false, message: `Kode undangan "${code}" sudah dipakai grup lain.` } } };
      }
      const newGroupId = `g-${Date.now()}`;
      const cur = body.currency === 'MYR' ? 'MYR' : 'IDR';
      const currentMonth = getCurrentMonthKey();
      db.groups.push({
        id: newGroupId,
        name: cleanName,
        currency: cur,
        adminId: user.id,
        treasurerId: user.id,
        memberIds: [user.id],
        monthlyDue,
        exchangeRate: Number(body.exchangeRate || 3545),
        inviteCode: code,
      });
      db.contributions.push({
        id: `c-${newGroupId}-${user.id}-${currentMonth}`,
        userId: user.id,
        groupId: newGroupId,
        month: currentMonth,
        amount: monthlyDue,
        currency: cur,
        paidAt: '',
        status: 'pending',
      });
      return {
        commit: true,
        payload: {
          status: 200,
          body: { success: true, groupId: newGroupId, message: `Grup "${cleanName}" berhasil dibuat (Kode: ${code}).`, state: sanitizeDbForClient(db) },
        },
      };
    });
    return jsonResponse(out.status, out.body);
  }

  // Groups: Join by code
  if (method === 'POST' && pathname === '/api/groups/join') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const user = db.users.find(u => u.id === body.userId);
      if (!user) return { commit: false, payload: { status: 401, body: { success: false, message: 'Belum login.' } } };
      const code = String(body.inviteCode || '').trim().toUpperCase();
      const target = db.groups.find(g => g.inviteCode.toUpperCase() === code);
      if (!target) return { commit: false, payload: { status: 404, body: { success: false, message: `Kode undangan "${code}" tidak ditemukan.` } } };
      const currentMonth = getCurrentMonthKey();
      if (!target.memberIds.includes(user.id)) {
        target.memberIds.push(user.id);
        const hasContrib = db.contributions.some(c => c.groupId === target.id && c.userId === user.id && c.month === currentMonth);
        if (!hasContrib) {
          db.contributions.push({
            id: `c-${target.id}-${user.id}-${currentMonth}`,
            userId: user.id,
            groupId: target.id,
            month: currentMonth,
            amount: target.monthlyDue,
            currency: target.currency,
            paidAt: '',
            status: 'pending',
          });
        }
      }
      return {
        commit: true,
        payload: {
          status: 200,
          body: { success: true, groupId: target.id, message: `Berhasil bergabung ke grup "${target.name}".`, state: sanitizeDbForClient(db) },
        },
      };
    });
    return jsonResponse(out.status, out.body);
  }

  // Groups: Delete group (strictly Group Admin)
  if (method === 'DELETE' && pathname.match(/^\/api\/groups\/[^/]+$/)) {
    const groupId = pathname.split('/')[3];
    const body = await readBodyJson().catch(() => ({}));
    const callerUserId = searchParams?.get('callerUserId') || body.callerUserId;
    const out = await storage.mutateDb(db => {
      const caller = db.users.find(u => u.id === callerUserId);
      const group = db.groups.find(g => g.id === groupId);
      if (!caller) return { commit: false, payload: { status: 401, body: { success: false, message: 'Belum login.' } } };
      if (!group) return { commit: false, payload: { status: 404, body: { success: false, message: 'Grup tidak ditemukan.' } } };
      if (!isUserGroupAdmin(caller, group)) {
        return { commit: false, payload: { status: 403, body: { success: false, message: 'Hanya Admin grup yang dapat menghapus grup ini.' } } };
      }
      db.groups = db.groups.filter(g => g.id !== groupId);
      db.transactions = db.transactions.filter(t => t.groupId !== groupId);
      db.contributions = db.contributions.filter(c => c.groupId !== groupId);
      db.inventoryItems = db.inventoryItems.filter(i => i.groupId !== groupId);
      db.budgets = db.budgets.filter(b => b.groupId !== groupId);
      return {
        commit: true,
        payload: {
          status: 200,
          body: { success: true, message: `Grup "${group.name}" berhasil dihapus.`, state: sanitizeDbForClient(db) },
        },
      };
    });
    return jsonResponse(out.status, out.body);
  }

  // Groups: Change treasurer (strictly Admin or active Treasurer)
  if (method === 'POST' && pathname === '/api/groups/treasurer') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const caller = db.users.find(u => u.id === body.callerUserId);
      const group = db.groups.find(g => g.id === body.groupId);
      if (!caller) return { commit: false, payload: { status: 401, body: { success: false, message: 'Belum login.' } } };
      if (!group) return { commit: false, payload: { status: 404, body: { success: false, message: 'Grup tidak ditemukan.' } } };
      if (!isUserGroupAdmin(caller, group) && group.treasurerId !== caller.id) {
        return { commit: false, payload: { status: 403, body: { success: false, message: 'Akses ditolak: hanya admin atau bendahara aktif yang dapat mengganti bendahara.' } } };
      }
      if (!group.memberIds.includes(body.newTreasurerId)) {
        return { commit: false, payload: { status: 400, body: { success: false, message: 'Bendahara baru harus merupakan anggota terdaftar pada grup ini.' } } };
      }
      group.treasurerId = body.newTreasurerId;
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  // Transactions: Add shared expense
  if (method === 'POST' && pathname === '/api/transactions') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const newTx = {
        ...body.tx,
        id: `t${Date.now()}`,
      };
      db.transactions.push(newTx);
      return { commit: true, payload: { status: 200, body: { success: true, transaction: newTx, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  // Transactions: Reimburse talangan (Admin or active Treasurer)
  if (method === 'POST' && pathname.match(/^\/api\/transactions\/[^/]+\/reimburse$/)) {
    const txId = pathname.split('/')[3];
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const caller = db.users.find(u => u.id === body.callerUserId);
      const tx = db.transactions.find(t => t.id === txId);
      if (!caller) return { commit: false, payload: { status: 401, body: { success: false, message: 'Belum login.' } } };
      if (!tx) return { commit: false, payload: { status: 404, body: { success: false, message: 'Transaksi tidak ditemukan.' } } };
      const group = db.groups.find(g => g.id === tx.groupId);
      if (!group) return { commit: false, payload: { status: 404, body: { success: false, message: 'Grup tidak ditemukan.' } } };
      if (!isUserGroupAdmin(caller, group) && group.treasurerId !== caller.id) {
        return { commit: false, payload: { status: 403, body: { success: false, message: 'Hanya admin atau bendahara aktif yang dapat melunasi talangan.' } } };
      }
      tx.isReimbursed = true;
      tx.reimbursedAt = new Date().toISOString();
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  // Personal transactions: Add
  if (method === 'POST' && pathname === '/api/personal-transactions') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const newTx = { ...body.tx, id: `pt${Date.now()}` };
      db.personalTransactions.push(newTx);
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  // Contributions: Pay
  if (method === 'POST' && pathname === '/api/contributions/pay') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const caller = db.users.find(u => u.id === body.callerUserId);
      const group = db.groups.find(g => g.id === body.groupId);
      if (!caller || !group) return { commit: false, payload: { status: 400, body: { success: false, message: 'Data tidak valid.' } } };
      if (body.userId !== caller.id && !isUserGroupAdmin(caller, group) && group.treasurerId !== caller.id) {
        return { commit: false, payload: { status: 403, body: { success: false, message: 'Anda hanya dapat membayar iuran untuk akun Anda sendiri.' } } };
      }
      const hasMatch = db.contributions.some(
        c => c.userId === body.userId && c.groupId === body.groupId && c.month === body.month
      );
      if (hasMatch) {
        db.contributions = db.contributions.map(c =>
          c.userId === body.userId && c.groupId === body.groupId && c.month === body.month
            ? { ...c, status: 'paid', paidAt: new Date().toISOString() }
            : c
        );
      } else {
        db.contributions.push({
          id: `c-${body.groupId}-${body.userId}-${body.month}`,
          userId: body.userId,
          groupId: body.groupId,
          month: body.month,
          amount: group.monthlyDue,
          currency: group.currency,
          paidAt: new Date().toISOString(),
          status: 'paid',
        });
      }
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  // Budgets: Add / Update / Delete
  if (method === 'POST' && pathname === '/api/budgets') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const targetMonth = body.month || getCurrentMonthKey();
      const existing = db.budgets.find(
        b => b.groupId === body.groupId && b.category === body.category && b.month === targetMonth
      );
      if (existing) {
        existing.limit = body.limit;
      } else {
        db.budgets.push({
          id: `b-${Date.now()}`,
          groupId: body.groupId,
          category: body.category,
          limit: body.limit,
          currency: body.currency,
          month: targetMonth,
          spent: 0,
        });
      }
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  if (method === 'PATCH' && pathname.startsWith('/api/budgets/')) {
    const id = pathname.split('/')[3];
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      db.budgets = db.budgets.map(b => (b.id === id ? { ...b, limit: body.limit } : b));
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  if (method === 'DELETE' && pathname.startsWith('/api/budgets/')) {
    const id = pathname.split('/')[3];
    const out = await storage.mutateDb(db => {
      db.budgets = db.budgets.filter(b => b.id !== id);
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  // Inventory: Add / Update / Delete / Restock
  if (method === 'POST' && pathname === '/api/inventory') {
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const newItem = { ...body.item, id: `i${Date.now()}` };
      db.inventoryItems.push(newItem);
      return { commit: true, payload: { status: 200, body: { success: true, item: newItem, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  if (method === 'POST' && pathname.match(/^\/api\/inventory\/[^/]+\/restock$/)) {
    const id = pathname.split('/')[3];
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      const item = db.inventoryItems.find(i => i.id === id);
      if (!item) return { commit: false, payload: { status: 404, body: { success: false, message: 'Barang tidak ditemukan.' } } };
      const addQty = Number(body.addQuantity || 0);
      const today = new Date().toISOString().slice(0, 10);
      item.quantity = Math.max(0, Number(item.quantity || 0) + addQty);
      item.lastChecked = today;
      item.lastRestockedAt = today;
      item.lastRestockedBy = body.userId;
      item.checkedBy = body.userId;
      if (body.purchasePrice && Number(body.purchasePrice) > 0) {
        item.purchasePrice = Number(body.purchasePrice);
        item.purchaseCurrency = body.purchaseCurrency || 'IDR';
        item.purchaseDate = today;
      }
      if (body.invoiceImageUrl) {
        item.invoiceImageUrl = body.invoiceImageUrl;
      }
      if (body.tx) {
        db.transactions.push({ ...body.tx, id: `t${Date.now()}` });
      }
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  if (method === 'PATCH' && pathname.startsWith('/api/inventory/')) {
    const id = pathname.split('/')[3];
    const body = await readBodyJson();
    const out = await storage.mutateDb(db => {
      db.inventoryItems = db.inventoryItems.map(i => (i.id === id ? { ...i, ...body.updates } : i));
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  if (method === 'DELETE' && pathname.startsWith('/api/inventory/')) {
    const id = pathname.split('/')[3];
    const out = await storage.mutateDb(db => {
      db.inventoryItems = db.inventoryItems.filter(i => i.id !== id);
      return { commit: true, payload: { status: 200, body: { success: true, state: sanitizeDbForClient(db) } } };
    });
    return jsonResponse(out.status, out.body);
  }

  return null;
}
