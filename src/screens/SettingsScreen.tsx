import React, { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import type { Currency } from '../types';
import { formatCurrency, getInitials, convertCurrency } from '../utils/formatters';
import {
  Crown, Lock, User, Building, Bell, Shield, KeyRound,
  CheckCircle2, Copy, Check, PlusCircle, LogIn, RefreshCw, ArrowRightLeft, Globe, Trash2, AlertTriangle, X,
} from 'lucide-react';

type Tab = 'profile' | 'hostel' | 'notifications' | 'currency';

export default function SettingsScreen() {
  const {
    currentUser, activeGroup, activeGroupMembers,
    isTreasurer, isGroupAdmin, changePassword,
    setGroupTreasurer, displayCurrency, setDisplayCurrency,
    globalExchangeRate, isLoadingRate, refreshGlobalRate,
    createGroup, joinGroupByCode, deleteGroup,
  } = useApp();

  const [tab, setTab] = useState<Tab>(() => (activeGroup ? 'profile' : 'hostel'));
  const [treasurerMsg, setTreasurerMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedTreasurerId, setSelectedTreasurerId] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Join / Create / Delete group state
  const [groupActionMode, setGroupActionMode] = useState<'none' | 'join' | 'create'>('none');
  const [joinCode, setJoinCode] = useState('');
  const [newGrpName, setNewGrpName] = useState('');
  const [newGrpCurrency, setNewGrpCurrency] = useState<Currency>('IDR');
  const [newGrpDue, setNewGrpDue] = useState('150000');
  const [newGrpCode, setNewGrpCode] = useState('');
  const [groupMsg, setGroupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingGroup, setDeletingGroup] = useState(false);

  // Currency converter state
  const [calcAmount, setCalcAmount] = useState('100');
  const [calcFrom, setCalcFrom] = useState<Currency>('MYR');

  // Password form
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!currentUser) return null;

  const isAdmin = isGroupAdmin;
  const canChangeTreasurer = isAdmin || isTreasurer;
  const candidateMembers = activeGroup
    ? activeGroupMembers.filter(m => m.id !== activeGroup.treasurerId)
    : [];

  const handleSetTreasurer = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const targetId = selectedTreasurerId || candidateMembers[0]?.id;
    if (!targetId) return;
    const result = await setGroupTreasurer(activeGroup.id, targetId);
    setTreasurerMsg({
      ok: result.success,
      text: result.success ? 'Bendahara berhasil diganti.' : (result.message ?? 'Gagal mengganti bendahara.'),
    });
    if (result.success) setSelectedTreasurerId('');
    setTimeout(() => setTreasurerMsg(null), 3500);
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      setPassMsg({ ok: false, text: 'Konfirmasi password baru tidak cocok.' });
      return;
    }
    const res = await changePassword(oldPass, newPass);
    setPassMsg({ ok: res.success, text: res.message ?? '' });
    if (res.success) {
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
    }
    setTimeout(() => setPassMsg(null), 3500);
  };

  const handleJoinGroup = async (e: FormEvent) => {
    e.preventDefault();
    const res = await joinGroupByCode(joinCode);
    setGroupMsg({ ok: res.success, text: res.message ?? '' });
    if (res.success) {
      setJoinCode('');
      setGroupActionMode('none');
    }
    setTimeout(() => setGroupMsg(null), 3500);
  };

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    const res = await createGroup({
      name: newGrpName,
      currency: newGrpCurrency,
      monthlyDue: Number(newGrpDue),
      inviteCode: newGrpCode,
    });
    setGroupMsg({ ok: res.success, text: res.message ?? '' });
    if (res.success) {
      setNewGrpName('');
      setNewGrpCode('');
      setGroupActionMode('none');
    }
    setTimeout(() => setGroupMsg(null), 4000);
  };

  const handleCopyInvite = () => {
    if (!activeGroup) return;
    navigator.clipboard.writeText(activeGroup.inviteCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleConfirmDeleteGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    if (deleteConfirmText.trim() !== activeGroup.name) {
      setGroupMsg({ ok: false, text: 'Nama grup yang diketik tidak cocok.' });
      return;
    }
    setDeletingGroup(true);
    const res = await deleteGroup(activeGroup.id);
    setDeletingGroup(false);
    setShowDeleteConfirm(false);
    setDeleteConfirmText('');
    setGroupMsg({ ok: res.success, text: res.message ?? '' });
    setTimeout(() => setGroupMsg(null), 4000);
  };

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'profile',       label: 'Profil',     icon: User     },
    { id: 'hostel',        label: 'Hostel',     icon: Building },
    { id: 'currency',      label: 'Mata Uang',  icon: Shield   },
    { id: 'notifications', label: 'Notifikasi', icon: Bell     },
  ];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-800 dark:text-white">Pengaturan</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Kelola preferensi akun privat Anda</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 dark:bg-white/10 rounded-xl p-1 w-fit flex-wrap">
        {tabs.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                tab === t.id
                  ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ── Profile tab ── */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
          <div className="card space-y-4">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-bold shadow"
                style={{ background: currentUser.avatarColor }}
              >
                {getInitials(currentUser.name)}
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-800 dark:text-white">{currentUser.name}</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{currentUser.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="badge bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                    {isAdmin ? '⚡ Admin' : '👤 Penghuni'}
                  </span>
                  {isTreasurer && (
                    <span className="badge bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-300">
                      👑 Bendahara
                    </span>
                  )}
                </div>
              </div>
            </div>
            <hr className="border-gray-100 dark:border-white/10" />
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-400">No. Kamar</p>
                <p className="font-semibold text-gray-800 dark:text-white">{currentUser.roomNumber}</p>
              </div>
              <div>
                <p className="text-gray-400">Bergabung</p>
                <p className="font-semibold text-gray-800 dark:text-white">{currentUser.joinDate}</p>
              </div>
              {currentUser.phone && (
                <div>
                  <p className="text-gray-400">Telepon</p>
                  <p className="font-semibold text-gray-800 dark:text-white">{currentUser.phone}</p>
                </div>
              )}
            </div>
          </div>

          {/* Change Password Card */}
          <form onSubmit={handleChangePassword} className="card space-y-4">
            <h3 className="font-semibold text-gray-800 dark:text-white flex items-center gap-2">
              <KeyRound size={17} className="text-indigo-500" />
              Keamanan &amp; Ubah Password
            </h3>
            {passMsg && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 ${
                  passMsg.ok
                    ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-500/30'
                    : 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30'
                }`}
              >
                {passMsg.ok ? <CheckCircle2 size={14} /> : <Lock size={14} />}
                {passMsg.text}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Password Lama</label>
              <input
                type="password"
                value={oldPass}
                onChange={e => setOldPass(e.target.value)}
                required
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Password Baru</label>
              <input
                type="password"
                value={newPass}
                onChange={e => setNewPass(e.target.value)}
                required
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">Konfirmasi Password Baru</label>
              <input
                type="password"
                value={confirmPass}
                onChange={e => setConfirmPass(e.target.value)}
                required
                className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold transition"
            >
              Simpan Password Baru
            </button>
          </form>
        </div>
      )}

      {/* ── Hostel tab ── */}
      {tab === 'hostel' && (
        <div className="space-y-4 max-w-2xl">
          {/* Group info */}
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-gray-800 dark:text-white">Info Grup Aktif</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setGroupActionMode(m => (m === 'join' ? 'none' : 'join'))}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/20 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5"
                >
                  <LogIn size={13} />
                  Gabung Grup
                </button>
                <button
                  type="button"
                  onClick={() => setGroupActionMode(m => (m === 'create' ? 'none' : 'create'))}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-xs font-semibold text-white"
                >
                  <PlusCircle size={13} />
                  Buat Grup Baru
                </button>
              </div>
            </div>

            {groupMsg && (
              <div
                className={`rounded-xl px-4 py-2.5 text-xs font-medium ${
                  groupMsg.ok
                    ? 'bg-green-50 dark:bg-green-500/10 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-500/30'
                    : 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30'
                }`}
              >
                {groupMsg.text}
              </div>
            )}

            {activeGroup ? (
              <>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><p className="text-gray-400">Nama</p><p className="font-semibold text-gray-800 dark:text-white">{activeGroup.name}</p></div>
                  <div><p className="text-gray-400">Mata Uang</p><p className="font-semibold text-gray-800 dark:text-white">{activeGroup.currency}</p></div>
                  <div><p className="text-gray-400">Iuran Bulanan</p><p className="font-semibold text-gray-800 dark:text-white">{formatCurrency(activeGroup.monthlyDue, activeGroup.currency)}</p></div>
                  <div><p className="text-gray-400">Anggota</p><p className="font-semibold text-gray-800 dark:text-white">{activeGroup.memberIds.length} orang</p></div>
                </div>

                {/* Invite Code (visible only to Admin or Active Treasurer) */}
                {canChangeTreasurer && (
                  <div className="pt-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-gray-400">Kode Undangan Grup (Bagikan ke penghuni baru)</p>
                      <p className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400">
                        {activeGroup.inviteCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-xs font-semibold"
                    >
                      {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                      {copiedCode ? 'Tersalin' : 'Salin Kode'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl bg-gray-50 dark:bg-white/5 border border-dashed border-gray-200 dark:border-white/15 p-5 text-center space-y-2">
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                  Belum ada grup aktif
                </p>
                <p className="text-xs text-gray-400">
                  Klik <strong>Buat Grup Baru</strong> untuk membuat hostel baru (Anda otomatis menjadi Admin) atau <strong>Gabung Grup</strong> memakai kode undangan.
                </p>
              </div>
            )}
          </div>

          {/* Join Existing Group Form */}
          {groupActionMode === 'join' && (
            <form onSubmit={handleJoinGroup} className="card space-y-3 border border-indigo-200 dark:border-indigo-500/30">
              <h4 className="text-sm font-semibold text-gray-800 dark:text-white">Gabung ke Grup Lain</h4>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Masukkan kode undangan grup"
                  required
                  className="flex-1 border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2 text-sm font-mono uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold"
                >
                  Gabung
                </button>
              </div>
            </form>
          )}

          {/* Create New Group Form */}
          {groupActionMode === 'create' && (
            <form onSubmit={handleCreateGroup} className="card space-y-3 border border-indigo-200 dark:border-indigo-500/30">
              <h4 className="text-sm font-semibold text-gray-800 dark:text-white">Buat Grup Hostel Baru</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Nama Grup</label>
                  <input
                    type="text"
                    value={newGrpName}
                    onChange={e => setNewGrpName(e.target.value)}
                    placeholder="Contoh: Hostel Melati 8"
                    required
                    className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Mata Uang</label>
                  <select
                    value={newGrpCurrency}
                    onChange={e => {
                      const cur = e.target.value as Currency;
                      setNewGrpCurrency(cur);
                      setNewGrpDue(cur === 'MYR' ? '50' : '150000');
                    }}
                    className="w-full border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="IDR">IDR (Rupiah)</option>
                    <option value="MYR">MYR (Ringgit)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Iuran ({newGrpCurrency})</label>
                  <input
                    type="number"
                    min={newGrpCurrency === 'MYR' ? '0.01' : '1'}
                    step={newGrpCurrency === 'MYR' ? '0.01' : '1'}
                    value={newGrpDue}
                    onChange={e => setNewGrpDue(e.target.value)}
                    required
                    className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Kode Undangan (Opsional)</label>
                  <input
                    type="text"
                    value={newGrpCode}
                    onChange={e => setNewGrpCode(e.target.value.toUpperCase())}
                    placeholder="Otomatis"
                    className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between text-xs bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 rounded-xl px-3.5 py-2">
                <span className="flex items-center gap-1.5">
                  <Globe size={13} />
                  Mengikuti Kurs Global Aktif:
                </span>
                <span className="font-bold">
                  1 MYR = Rp {Math.round(globalExchangeRate.rate).toLocaleString('id-ID')}
                </span>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold"
              >
                Buat Grup &amp; Aktifkan
              </button>
            </form>
          )}

          {/* Dedicated Treasurer Management Panel — strictly mounted ONLY for Admin or Active Treasurer */}
          {activeGroup && canChangeTreasurer && candidateMembers.length > 0 && (
            <form onSubmit={handleSetTreasurer} className="card border border-indigo-200 dark:border-indigo-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                  <Crown size={16} className="text-yellow-500" />
                  Kelola Bendahara (Khusus Admin / Bendahara)
                </h3>
                <span className="badge bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                  {isAdmin ? 'Akses Admin' : 'Akses Bendahara'}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Pilih anggota terdaftar untuk menerima jabatan bendahara grup ini.
              </p>
              {treasurerMsg && (
                <div
                  className={`rounded-xl px-4 py-2.5 text-xs font-medium ${
                    treasurerMsg.ok
                      ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30'
                      : 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30'
                  }`}
                >
                  {treasurerMsg.text}
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <select
                  value={selectedTreasurerId || candidateMembers[0]?.id || ''}
                  onChange={e => setSelectedTreasurerId(e.target.value)}
                  className="flex-1 border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3.5 py-2.5 text-sm"
                >
                  {candidateMembers.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Kamar {m.roomNumber})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold transition"
                >
                  Konfirmasi Ganti Bendahara
                </button>
              </div>
            </form>
          )}

          {/* Read-only Member List (Email hidden from non-admins to preserve privacy) */}
          {activeGroup && (
            <div className="card">
              <h3 className="font-semibold text-gray-800 dark:text-white mb-4">Daftar Anggota Hostel</h3>
              <div className="space-y-3">
                {activeGroupMembers.map(member => {
                  const isT = activeGroup.treasurerId === member.id;
                  const isMemberAdmin = activeGroup.adminId
                    ? activeGroup.adminId === member.id
                    : member.role === 'admin';
                  const canSeeEmail = isAdmin || member.id === currentUser.id;
                  return (
                    <div key={member.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                        style={{ background: member.avatarColor }}
                      >
                        {getInitials(member.name)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 dark:text-white">{member.name}</p>
                        <p className="text-xs text-gray-400">
                          Kamar {member.roomNumber}
                          {canSeeEmail ? ` · ${member.email}` : ' · Akun Privat'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isMemberAdmin && (
                          <span className="badge bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300">
                            Admin
                          </span>
                        )}
                        {isT ? (
                          <span className="badge bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-300 flex items-center gap-1">
                            <Crown size={12} /> Bendahara
                          </span>
                        ) : (
                          !isMemberAdmin && (
                            <span className="text-xs text-gray-400 dark:text-gray-500">
                              Penghuni
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Danger Zone: Delete Group (Strictly for Group Admin) */}
          {activeGroup && isAdmin && (
            <div className="card border border-red-200 dark:border-red-500/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-red-600 dark:text-red-400 flex items-center gap-2">
                    <AlertTriangle size={16} />
                    Hapus Grup Hostel
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Jika grup salah dibuat, Admin dapat menghapus permanen grup beserta transaksi, iuran, anggaran, dan inventarisnya.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmText('');
                    setShowDeleteConfirm(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition"
                >
                  <Trash2 size={14} />
                  Hapus Grup Ini
                </button>
              </div>
            </div>
          )}

          {showDeleteConfirm && activeGroup && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
              <form
                onSubmit={handleConfirmDeleteGroup}
                className="bg-white dark:bg-[#1E1D30] rounded-2xl w-full max-w-md p-6 shadow-2xl border border-red-200 dark:border-red-500/30 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-bold text-red-600 dark:text-red-400 flex items-center gap-2">
                    <AlertTriangle size={18} />
                    Konfirmasi Hapus Grup
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                  Tindakan ini permanen dan akan menghapus grup <strong>{activeGroup.name}</strong> beserta seluruh transaksi, iuran, anggaran, dan inventarisnya.
                </p>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Ketik ulang nama grup <span className="font-mono font-bold text-red-600 dark:text-red-400">{activeGroup.name}</span> untuk konfirmasi:
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={e => setDeleteConfirmText(e.target.value)}
                    placeholder={activeGroup.name}
                    required
                    className="w-full border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(false)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-white/20 text-xs font-semibold text-gray-700 dark:text-gray-200"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={deletingGroup || deleteConfirmText.trim() !== activeGroup.name}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition"
                  >
                    {deletingGroup ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ── Currency tab ── */}
      {tab === 'currency' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
          <div className="card space-y-4">
            <h3 className="font-semibold text-gray-800 dark:text-white">Preferensi Mata Uang Tampilan</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Pilih mata uang tampilan default untuk dashboard, anggaran, iuran, dan laporan.
            </p>
            <div className="flex gap-3">
              {(['IDR', 'MYR'] as const).map(c => (
                <button
                  key={c}
                  onClick={() => setDisplayCurrency(c)}
                  className={`flex-1 py-3 rounded-xl font-semibold text-sm transition ${
                    displayCurrency === c
                      ? 'bg-indigo-500 text-white shadow'
                      : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                  }`}
                >
                  {c === 'IDR' ? '🇮🇩 Rupiah' : '🇲🇾 Ringgit'}
                </button>
              ))}
            </div>

            <div className="p-4 bg-gray-50 dark:bg-white/5 rounded-xl text-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Kurs Global Aktif</span>
                <span
                  className={`badge ${
                    globalExchangeRate.isLive
                      ? 'bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-300'
                      : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {globalExchangeRate.source === 'live'
                    ? 'Live API'
                    : globalExchangeRate.source === 'cache'
                    ? 'Cache'
                    : 'Fallback'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-xs text-gray-400">1 MYR =</p>
                  <p className="font-bold text-gray-800 dark:text-white">
                    Rp {globalExchangeRate.rate.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-400">1 IDR =</p>
                  <p className="font-bold text-gray-800 dark:text-white">
                    RM {(1 / globalExchangeRate.rate).toFixed(6)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-gray-200/70 dark:border-white/10">
                <span className="text-[11px] text-gray-400">
                  Update: {new Date(globalExchangeRate.lastUpdated).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <button
                  type="button"
                  onClick={refreshGlobalRate}
                  disabled={isLoadingRate}
                  className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                >
                  <RefreshCw size={13} className={isLoadingRate ? 'animate-spin' : ''} />
                  {isLoadingRate ? 'Memuat...' : 'Perbarui Kurs Global'}
                </button>
              </div>
            </div>
          </div>

          {/* Quick Converter */}
          <div className="card space-y-4">
            <h3 className="font-semibold text-gray-800 dark:text-white flex items-center gap-2">
              <ArrowRightLeft size={16} className="text-indigo-500" />
              Kalkulator Konversi MYR ⇄ IDR
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Hitung konversi langsung menggunakan kurs global aktif.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step={calcFrom === 'MYR' ? '0.01' : '100'}
                value={calcAmount}
                onChange={e => setCalcAmount(e.target.value)}
                className="flex-1 border border-gray-200 dark:border-white/20 dark:bg-white/5 dark:text-white rounded-xl px-3.5 py-2.5 text-sm font-semibold"
              />
              <select
                value={calcFrom}
                onChange={e => setCalcFrom(e.target.value as Currency)}
                className="border border-gray-200 dark:border-white/20 dark:bg-[#1E1D30] dark:text-white rounded-xl px-3 py-2.5 text-sm font-semibold"
              >
                <option value="MYR">MYR</option>
                <option value="IDR">IDR</option>
              </select>
              <button
                type="button"
                onClick={() => setCalcFrom(prev => (prev === 'MYR' ? 'IDR' : 'MYR'))}
                className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300"
                title="Tukar arah konversi"
              >
                <ArrowRightLeft size={16} />
              </button>
            </div>
            <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-100 dark:border-indigo-500/30 flex items-center justify-between">
              <span className="text-xs text-indigo-600 dark:text-indigo-300 font-medium">
                {formatCurrency(parseFloat(calcAmount) || 0, calcFrom)} =
              </span>
              <span className="text-lg font-bold text-indigo-700 dark:text-indigo-200">
                {formatCurrency(
                  convertCurrency(
                    parseFloat(calcAmount) || 0,
                    calcFrom,
                    calcFrom === 'MYR' ? 'IDR' : 'MYR',
                    globalExchangeRate.rate
                  ),
                  calcFrom === 'MYR' ? 'IDR' : 'MYR'
                )}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ── Notifications tab ── */}
      {tab === 'notifications' && (
        <div className="card max-w-sm space-y-4">
          <h3 className="font-semibold text-gray-800 dark:text-white">Notifikasi</h3>
          {[
            { label: 'Pengingat iuran bulanan', desc: 'Notifikasi 3 hari sebelum jatuh tempo' },
            { label: 'Pengeluaran baru',         desc: 'Saat ada transaksi baru di grup' },
            { label: 'Inventaris perlu perhatian',desc: 'Item kondisi buruk atau rusak' },
          ].map(n => (
            <div key={n.label} className="flex items-center justify-between py-2">
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-white">{n.label}</p>
                <p className="text-xs text-gray-400">{n.desc}</p>
              </div>
              <div className="w-10 h-6 bg-indigo-500 rounded-full relative cursor-pointer">
                <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
