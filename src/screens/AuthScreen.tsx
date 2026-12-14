import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { Currency } from '../types';
import { Lock, UserPlus, LogIn, Users, PlusCircle, Globe } from 'lucide-react';

export default function AuthScreen() {
  const { login, register, globalExchangeRate, users } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Login state
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');

  // Register state
  const [regName, setRegName]         = useState('');
  const [regEmail, setRegEmail]       = useState('');
  const [regRoom, setRegRoom]         = useState('');
  const [regPhone, setRegPhone]       = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm]   = useState('');

  // Group choice during register
  const [groupMode, setGroupMode]               = useState<'join' | 'create'>('join');
  const [inviteCode, setInviteCode]             = useState('');
  const [newGroupName, setNewGroupName]         = useState('');
  const [newGroupCurrency, setNewGroupCurrency] = useState<Currency>('IDR');
  const [newGroupDue, setNewGroupDue]           = useState('150000');
  const [newGroupCode, setNewGroupCode]         = useState('');

  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await login(email.trim(), password);
    setLoading(false);
    if (!res.success) setError(res.message ?? 'Login gagal.');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (regPassword !== regConfirm) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setLoading(true);

    const res = await register({
      name: regName,
      email: regEmail,
      password: regPassword,
      roomNumber: regRoom,
      phone: regPhone,
      groupMode,
      inviteCode: groupMode === 'join' ? inviteCode : undefined,
      newGroupName: groupMode === 'create' ? newGroupName : undefined,
      newGroupCurrency: groupMode === 'create' ? newGroupCurrency : undefined,
      newGroupMonthlyDue: groupMode === 'create' ? Number(newGroupDue) : undefined,
      newGroupInviteCode: groupMode === 'create' ? newGroupCode : undefined,
    });

    setLoading(false);
    if (!res.success) {
      setError(res.message ?? 'Pendaftaran akun gagal.');
    }
  };

  const handleCurrencyPreset = (c: Currency) => {
    setNewGroupCurrency(c);
    setNewGroupDue(c === 'MYR' ? '50' : '150000');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-950 via-purple-950 to-indigo-900 p-4 py-8">
      <div className="w-full max-w-lg">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-500 mb-3 shadow-lg">
            <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8 text-white" stroke="currentColor" strokeWidth="2">
              <path d="M3 12L12 3l9 9v9H3v-9z" strokeLinejoin="round" />
              <path d="M9 21V12h6v9" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white">HostelFlow</h1>
          <p className="text-indigo-300 mt-1 text-sm">Finance &amp; Inventory Management · Dual Currency IDR &amp; MYR</p>
        </div>

        {/* Card */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 sm:p-8 shadow-2xl border border-white/20">
          {users.length === 0 && (
            <div className="mb-5 p-3.5 rounded-xl bg-indigo-500/20 border border-indigo-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-xs text-indigo-100 leading-relaxed">
                <strong className="text-white block">Sistem Siap Digunakan (Data Bersih)</strong>
                Belum ada akun terdaftar. Daftarkan akun pertama sebagai Admin &amp; buat grup hostel Anda.
              </div>
              {mode !== 'register' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setGroupMode('create');
                    setError('');
                  }}
                  className="flex-shrink-0 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold transition"
                >
                  Buat Akun Pertama →
                </button>
              )}
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 bg-black/25 p-1 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-indigo-500 text-white shadow'
                  : 'text-indigo-200 hover:text-white'
              }`}
            >
              <LogIn size={16} />
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-indigo-500 text-white shadow'
                  : 'text-indigo-200 hover:text-white'
              }`}
            >
              <UserPlus size={16} />
              Daftar Akun Baru
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-indigo-200 text-sm font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="nama@hostel.com"
                  required
                  className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-indigo-300 focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
                />
              </div>

              <div>
                <label className="block text-indigo-200 text-sm font-medium mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-indigo-300 focus:ring-2 focus:ring-indigo-400 focus:border-transparent transition"
                />
              </div>

              {error && (
                <div className="bg-red-500/20 border border-red-400/40 rounded-xl px-4 py-3 text-red-200 text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold rounded-xl py-3 mt-2 transition shadow-lg"
              >
                {loading ? 'Masuk...' : 'Masuk ke Akun Privat'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-indigo-200 text-xs font-medium mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    value={regName}
                    onChange={e => setRegName(e.target.value)}
                    placeholder="Contoh: Rina Sari"
                    required
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-indigo-300"
                  />
                </div>
                <div>
                  <label className="block text-indigo-200 text-xs font-medium mb-1">No. Kamar</label>
                  <input
                    type="text"
                    value={regRoom}
                    onChange={e => setRegRoom(e.target.value)}
                    placeholder="Contoh: E1"
                    required
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-indigo-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-indigo-200 text-xs font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={e => setRegEmail(e.target.value)}
                    placeholder="rina@hostel.com"
                    required
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-indigo-300"
                  />
                </div>
                <div>
                  <label className="block text-indigo-200 text-xs font-medium mb-1">No. HP (Opsional)</label>
                  <input
                    type="text"
                    value={regPhone}
                    onChange={e => setRegPhone(e.target.value)}
                    placeholder="0812..."
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-indigo-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-indigo-200 text-xs font-medium mb-1">Password</label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={e => setRegPassword(e.target.value)}
                    placeholder="Min. 4 karakter"
                    required
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-indigo-300"
                  />
                </div>
                <div>
                  <label className="block text-indigo-200 text-xs font-medium mb-1">Konfirmasi Password</label>
                  <input
                    type="password"
                    value={regConfirm}
                    onChange={e => setRegConfirm(e.target.value)}
                    placeholder="Ulangi password"
                    required
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-indigo-300"
                  />
                </div>
              </div>

              {/* Group Choice: Join Existing vs Create New */}
              <div className="pt-2 border-t border-white/15 space-y-3">
                <label className="block text-indigo-200 text-xs font-semibold uppercase tracking-wider">
                  Pilih Grup Hostel
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => { setGroupMode('join'); setError(''); }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-semibold transition ${
                      groupMode === 'join'
                        ? 'bg-indigo-500/40 border-indigo-400 text-white'
                        : 'bg-white/5 border-white/15 text-indigo-200 hover:bg-white/10'
                    }`}
                  >
                    <Users size={14} />
                    Gabung Grup Ada
                  </button>
                  <button
                    type="button"
                    onClick={() => { setGroupMode('create'); setError(''); }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-semibold transition ${
                      groupMode === 'create'
                        ? 'bg-indigo-500/40 border-indigo-400 text-white'
                        : 'bg-white/5 border-white/15 text-indigo-200 hover:bg-white/10'
                    }`}
                  >
                    <PlusCircle size={14} />
                    Buat Grup Baru
                  </button>
                </div>

                {groupMode === 'join' ? (
                  <div>
                    <label className="block text-indigo-200 text-xs font-medium mb-1">
                      Kode Undangan Grup
                    </label>
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={e => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="Masukkan kode undangan dari bendahara/admin"
                      required
                      className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono placeholder-indigo-300 uppercase"
                    />
                  </div>
                ) : (
                  <div className="space-y-3 bg-black/20 p-3.5 rounded-xl border border-white/10">
                    <div>
                      <label className="block text-indigo-200 text-xs font-medium mb-1">Nama Grup Hostel Baru</label>
                      <input
                        type="text"
                        value={newGroupName}
                        onChange={e => setNewGroupName(e.target.value)}
                        placeholder="Contoh: Hostel Melati 8"
                        required
                        className="w-full bg-white/10 border border-white/20 rounded-xl px-3.5 py-2 text-sm text-white placeholder-indigo-300"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-indigo-200 text-xs font-medium mb-1">Mata Uang Utama</label>
                        <select
                          value={newGroupCurrency}
                          onChange={e => handleCurrencyPreset(e.target.value as Currency)}
                          className="w-full bg-[#1E1D30] border border-white/20 rounded-xl px-3 py-2 text-sm text-white"
                        >
                          <option value="IDR">🇮🇩 IDR (Rupiah)</option>
                          <option value="MYR">🇲🇾 MYR (Ringgit)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-indigo-200 text-xs font-medium mb-1">
                          Iuran Bulanan ({newGroupCurrency})
                        </label>
                        <input
                          type="number"
                          min={newGroupCurrency === 'MYR' ? '0.01' : '1'}
                          step={newGroupCurrency === 'MYR' ? '0.01' : '1'}
                          value={newGroupDue}
                          onChange={e => setNewGroupDue(e.target.value)}
                          required
                          className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-indigo-200 text-xs font-medium mb-1">Kode Undangan (Opsional)</label>
                        <input
                          type="text"
                          value={newGroupCode}
                          onChange={e => setNewGroupCode(e.target.value.toUpperCase())}
                          placeholder="Otomatis jika kosong"
                          className="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-sm text-white font-mono placeholder-indigo-300 uppercase"
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs text-indigo-200 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                        <span className="flex items-center gap-1.5">
                          <Globe size={13} className="text-indigo-300" />
                          Kurs Global Aktif:
                        </span>
                        <span className="font-semibold text-white">
                          1 MYR = Rp {Math.round(globalExchangeRate.rate).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="bg-red-500/20 border border-red-400/40 rounded-xl px-4 py-3 text-red-200 text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold rounded-xl py-3 transition shadow-lg"
              >
                {loading
                  ? 'Memproses...'
                  : groupMode === 'create'
                  ? 'Daftar & Buat Grup Baru'
                  : 'Daftar & Gabung Grup'}
              </button>
            </form>
          )}

          <div className="mt-6 p-3.5 bg-white/5 rounded-xl border border-white/10 flex items-start gap-2.5">
            <Lock size={15} className="text-indigo-300 flex-shrink-0 mt-0.5" />
            <p className="text-indigo-200 text-xs leading-relaxed">
              Setiap akun penghuni bersifat privat dan terlindungi kata sandi. Gunakan menu{' '}
              <strong className="text-white">Keluar</strong> di sidebar sebelum berganti akun.
            </p>
          </div>
        </div>

        <p className="text-center text-indigo-400 text-xs mt-6">
          HostelFlow v1.0 · Dual Currency IDR &amp; MYR
        </p>
      </div>
    </div>
  );
}
