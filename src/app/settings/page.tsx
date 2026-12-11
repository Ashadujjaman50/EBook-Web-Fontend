'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Minus,
  MonitorSmartphone,
  Palette,
  Plus,
  RefreshCw,
  Shield,
  Smartphone,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import {
  API_BASE_URL,
  createOrRefreshSession,
  fetchDevices,
  removeDevice,
  updateUserPreferences,
  WEB_SESSION_TOKEN_KEY,
  type DeviceSession,
} from '@/lib/api/client';
import { hashPinPbkdf2, verifyPinPbkdf2 } from '@/lib/crypto';
import { signOutFirebase } from '@/lib/firebase';
import { AKHOR_FONT_OPTIONS, resolveFontFamilyCss } from '@/lib/fonts';
import {
  useAkhorStore,
  type WebPaperTheme,
  type WebThemeMode,
} from '@/store/useAkhorStore';
import type { UserPreferences } from '@/types/akhor';

const READING_FONT_CARDS = [
  { key: 'NOTO_SERIF_BENGALI', title: 'Noto Serif Bengali', subtitle: 'বাংলা সাহিত্য • Serif' },
  { key: 'NOTO_SANS_BENGALI', title: 'Noto Sans Bengali', subtitle: 'আধুনিক বাংলা • Sans' },
  { key: 'HIND_SILIGURI', title: 'Hind Siliguri', subtitle: 'মসৃণ পাঠ্য • Siliguri' },
  { key: 'LORA_SERIF', title: 'Literary Serif', subtitle: 'Classic Editorial Serif' },
  { key: 'PLUS_JAKARTA_SANS', title: 'Clean Sans', subtitle: 'Modern Clean Sans' },
  { key: 'SYSTEM', title: 'System Font', subtitle: 'Device Default Font' },
] as const;

type SettingsTab = 'GENERAL' | 'READING' | 'SECURITY' | 'DEVICES';

export default function SettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const user = useAkhorStore((s) => s.user);
  const preferences = useAkhorStore((s) => s.preferences);
  const setSession = useAkhorStore((s) => s.setSession);
  const webThemeMode = useAkhorStore((s) => s.themeMode);
  const setWebThemeMode = useAkhorStore((s) => s.setWebThemeMode);
  const webPaperTheme = useAkhorStore((s) => s.webPaperTheme);
  const setWebPaperTheme = useAkhorStore((s) => s.setWebPaperTheme);

  const [activeTab, setActiveTab] = useState<SettingsTab>('GENERAL');
  const [authorName, setAuthorName] = useState(user?.authorDisplayName || user?.displayName || '');
  const [savingAccount, setSavingAccount] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // PIN Modals State
  const [pinModalMode, setPinModalMode] = useState<'ENABLE' | 'DISABLE' | 'CHANGE' | null>(null);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Device Management State
  const [devices, setDevices] = useState<DeviceSession[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);

  const [prefs, setPrefs] = useState<UserPreferences>({
    readingFont: preferences?.readingFont || 'NOTO_SERIF_BENGALI',
    readingFontSize: preferences?.readingFontSize || 18,
    readingLineHeight: preferences?.readingLineHeight || 'NORMAL',
    readingLineSpacingSp: preferences?.readingLineSpacingSp || 24,
    readingWidth: preferences?.readingWidth || 'COMFORTABLE',
    libraryViewMode: preferences?.libraryViewMode || 'GRID',
    librarySort: preferences?.librarySort || 'RECENTLY_UPDATED',
  });

  useEffect(() => {
    if (user) {
      setAuthorName(user.authorDisplayName || user.displayName || '');
    }
  }, [user]);

  useEffect(() => {
    if (preferences) {
      setPrefs((prev) => ({ ...prev, ...preferences }));
    }
  }, [preferences]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    if (activeTab !== 'DEVICES') return;
    let cancelled = false;
    async function loadDevices() {
      setLoadingDevices(true);
      try {
        const res = await fetchDevices();
        if (!cancelled) setDevices(res.devices);
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoadingDevices(false);
      }
    }
    void loadDevices();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  function showToast(msg: string) {
    setToastMessage(msg);
  }

  async function saveAuthorName() {
    setSavingAccount(true);
    try {
      const res = await createOrRefreshSession(undefined, {
        authorDisplayName: authorName.trim() || user?.displayName || 'Author',
      });
      setSession(res.user, res.preferences);
      showToast('লেখকের নাম আপডেট হয়েছে।');
    } catch {
      showToast('অ্যাকাউন্ট আপডেট করতে সমস্যা হয়েছে।');
    } finally {
      setSavingAccount(false);
    }
  }

  async function savePrefPatch(patch: Partial<UserPreferences>) {
    const merged: UserPreferences = { ...prefs, ...patch };
    setPrefs(merged);
    if (user) {
      setSession(user, { ...(preferences || {}), ...merged });
    }
    try {
      const res = await updateUserPreferences(patch);
      setSession(user, res.preferences);
      showToast('সেটিংস সেভ ও সিঙ্ক হয়েছে।');
    } catch {
      showToast('প্রেফারেন্স সেভ করতে সমস্যা হয়েছে।');
    }
  }

  function openPinModal(mode: 'ENABLE' | 'DISABLE' | 'CHANGE') {
    setOldPin('');
    setNewPin('');
    setConfirmPin('');
    setPinError(null);
    setPinModalMode(mode);
  }

  async function handlePinModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPinError(null);
    setSavingAccount(true);
    try {
      if (pinModalMode === 'ENABLE') {
        if (newPin.trim().length < 4) {
          setPinError('পিন কমপক্ষে ৪ ডিজিটের হতে হবে।');
          return;
        }
        if (newPin !== confirmPin) {
          setPinError('নতুন পিন ও কনফার্ম পিন মিলছে না।');
          return;
        }
        const hash = await hashPinPbkdf2(newPin.trim());
        const res = await createOrRefreshSession(undefined, {
          lockModeEnabled: true,
          lockPinHash: hash,
        });
        setSession(res.user, res.preferences);
        setPinModalMode(null);
        showToast('Private Lock Mode চালু করা হয়েছে।');
      } else if (pinModalMode === 'DISABLE') {
        if (user?.lockPinHash) {
          const ok = await verifyPinPbkdf2(oldPin.trim(), user.lockPinHash);
          if (!ok) {
            setPinError('বর্তমান পিন সঠিক নয়।');
            return;
          }
        }
        const res = await createOrRefreshSession(undefined, {
          lockModeEnabled: false,
        });
        setSession(res.user, res.preferences);
        setPinModalMode(null);
        showToast('Private Lock Mode বন্ধ করা হয়েছে।');
      } else if (pinModalMode === 'CHANGE') {
        if (user?.lockPinHash) {
          const ok = await verifyPinPbkdf2(oldPin.trim(), user.lockPinHash);
          if (!ok) {
            setPinError('পুরনো পিন সঠিক নয়।');
            return;
          }
        }
        if (newPin.trim().length < 4) {
          setPinError('নতুন পিন কমপক্ষে ৪ ডিজিটের হতে হবে।');
          return;
        }
        if (newPin !== confirmPin) {
          setPinError('নতুন পিন ও কনফার্ম পিন মিলছে না।');
          return;
        }
        const hash = await hashPinPbkdf2(newPin.trim());
        const res = await createOrRefreshSession(undefined, {
          lockModeEnabled: true,
          lockPinHash: hash,
        });
        setSession(res.user, res.preferences);
        setPinModalMode(null);
        showToast('Lock PIN সফলভাবে পরিবর্তন হয়েছে।');
      }
    } catch {
      setPinError('সার্ভারে সেভ করতে সমস্যা হয়েছে।');
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleManualSync() {
    setSyncing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ['sync-pull'] });
      showToast('ক্লাউড ডেটা সফলভাবে রিফ্রেশ হয়েছে।');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <AppShell title="অ্যাকাউন্ট ও ওয়েব সেটিংস">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Settings Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
          {(
            [
              ['GENERAL', 'সাধারণ ও থিম', Palette],
              ['READING', 'Reading Defaults', BookOpen],
              ['SECURITY', 'অ্যাকাউন্ট ও প্রাইভেট লক', Shield],
              ['DEVICES', 'Device Management', MonitorSmartphone],
            ] as const
          ).map(([tabKey, label, Icon]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === tabKey
                  ? 'bg-[var(--primary)] text-[var(--surface)]'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--soft-surface)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: GENERAL & WEB THEME */}
        {activeTab === 'GENERAL' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
              <div className="mb-4 flex items-center gap-2.5">
                <Palette className="h-5 w-5 text-[var(--primary)]" />
                <div>
                  <h3 className="serif-font text-base font-bold">
                    Web থিম ও রিডার স্টাইল (Web-Only Theme)
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    ওয়েবের থিম ও পেপার স্টাইল শুধু ব্রাউজারে সেভ থাকে (মোবাইল অ্যাপের থিম আলাদা
                    থাকবে)।
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[var(--text-muted)]">
                      Web Theme Mode
                    </label>
                    <div className="mt-2 grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--elevated)] p-1">
                      {(
                        [
                          ['SYSTEM', 'System'],
                          ['LIGHT', 'Light'],
                          ['DARK', 'Dark'],
                        ] as const
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setWebThemeMode(mode);
                            showToast(`Web থিম ${label} করা হয়েছে।`);
                          }}
                          className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                            webThemeMode === mode
                              ? 'bg-[var(--primary)] text-[var(--surface)] shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--text-muted)]">
                      Library View
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--elevated)] p-1">
                      {(['GRID', 'LIST'] as const).map((vm) => (
                        <button
                          key={vm}
                          type="button"
                          onClick={() => void savePrefPatch({ libraryViewMode: vm })}
                          className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                            prefs.libraryViewMode === vm
                              ? 'bg-[var(--primary)] text-[var(--surface)] shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {vm === 'GRID' ? 'Grid' : 'List'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Reading Paper (Android App-Style Visual Swatch Cards) */}
                <div>
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    Reading Paper
                  </label>
                  <div className="mt-2.5 grid grid-cols-3 gap-3">
                    {(
                      [
                        {
                          mode: 'LIGHT' as WebPaperTheme,
                          label: 'Paper Light',
                          swatchBg: '#F5F5EF',
                          swatchFg: '#252B26',
                          swatchBorder: '#E0E2DA',
                        },
                        {
                          mode: 'SEPIA' as WebPaperTheme,
                          label: 'Warm Sepia',
                          swatchBg: '#F1E4CA',
                          swatchFg: '#3B2E22',
                          swatchBorder: '#DECBA7',
                        },
                        {
                          mode: 'DARK' as WebPaperTheme,
                          label: 'Night Ink',
                          swatchBg: '#161E19',
                          swatchFg: '#E6ECE5',
                          swatchBorder: '#2C3830',
                        },
                      ] as const
                    ).map((paper) => {
                      const selected = webPaperTheme === paper.mode;
                      return (
                        <button
                          key={paper.mode}
                          type="button"
                          onClick={() => {
                            setWebPaperTheme(paper.mode);
                            showToast(`Reading Paper ${paper.label} করা হয়েছে।`);
                          }}
                          className={`flex flex-col items-center rounded-2xl border p-2.5 transition ${
                            selected
                              ? 'border-2 border-[var(--primary)] bg-[var(--soft-surface)]/75'
                              : 'border-[var(--border)] bg-[var(--elevated)] hover:border-[var(--primary)]/50'
                          }`}
                        >
                          <div
                            className="serif-font flex h-12 w-full items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold"
                            style={{
                              backgroundColor: paper.swatchBg,
                              color: paper.swatchFg,
                              borderColor: paper.swatchBorder,
                            }}
                          >
                            <span>অAa</span>
                            {selected && <Check className="h-3.5 w-3.5" />}
                          </div>
                          <span
                            className={`mt-2 text-xs font-semibold ${
                              selected ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {paper.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Cloud className="h-5 w-5 text-[var(--primary)]" />
                  <div>
                    <h3 className="serif-font text-base font-bold">লাইভ ক্লাউড সিঙ্ক ও সার্ভার</h3>
                    <p className="text-xs text-[var(--text-muted)]">{API_BASE_URL}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleManualSync}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2 text-xs font-semibold hover:bg-[var(--soft-surface)]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: READING DEFAULTS */}
        {activeTab === 'READING' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="serif-font text-base font-bold">Reading Defaults</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    রিডার ফন্ট, সাইজ, লাইন স্পেসিং ও কলামের প্রস্থ — মোবাইল ও ওয়েবে সিঙ্ক হয়।
                  </p>
                </div>
              </div>

              {/* Live Typography Preview Card */}
              <div
                className="mb-5 rounded-2xl bg-[#161E19] px-5 py-4 text-[#E6ECE5] shadow-inner"
                style={{
                  fontFamily: resolveFontFamilyCss(prefs.readingFont),
                  fontSize: `${prefs.readingFontSize || 18}px`,
                  lineHeight: `${Math.max((prefs.readingFontSize || 18) + 4, prefs.readingLineSpacingSp || 24)}px`,
                }}
              >
                <p className="font-medium">নিজের লেখা, নিজের পৃথিবী</p>
                <p className="mt-1 opacity-80">Every quiet page keeps a world alive.</p>
              </div>

              {/* Font Family (3x2 Grid) */}
              <div className="mb-5">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Font Family</label>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {READING_FONT_CARDS.map((card) => {
                    const selected = (prefs.readingFont || 'NOTO_SERIF_BENGALI') === card.key;
                    const opt = AKHOR_FONT_OPTIONS.find((f) => f.key === card.key);
                    return (
                      <button
                        key={card.key}
                        type="button"
                        onClick={() => void savePrefPatch({ readingFont: card.key })}
                        className={`rounded-2xl border px-4 py-3 text-left transition ${
                          selected
                            ? 'border-2 border-[var(--primary)] bg-[var(--soft-surface)]/75'
                            : 'border-[var(--border)] bg-[var(--elevated)] hover:border-[var(--primary)]/50'
                        }`}
                      >
                        <div
                          className={`text-sm font-semibold ${
                            selected ? 'text-[var(--primary)]' : 'text-[var(--text-main)]'
                          }`}
                          style={{ fontFamily: opt?.cssFamily }}
                        >
                          {card.title}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {card.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Size (12–32 sp with - / badge / + and slider) */}
              <div className="mb-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">Font Size</div>
                    <div className="text-xs text-[var(--text-muted)]">Default reader body size</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void savePrefPatch({
                          readingFontSize: Math.max(12, (prefs.readingFontSize || 18) - 1),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--elevated)] hover:bg-[var(--soft-surface)]"
                      title="Decrease font size"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void savePrefPatch({ readingFontSize: 18 })}
                      title="Reset to 18 sp"
                      className="min-w-[62px] rounded-xl bg-[var(--soft-surface)] px-3 py-1.5 text-center text-xs font-bold text-[var(--primary)]"
                    >
                      {prefs.readingFontSize || 18} sp
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void savePrefPatch({
                          readingFontSize: Math.min(32, (prefs.readingFontSize || 18) + 1),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--elevated)] hover:bg-[var(--soft-surface)]"
                      title="Increase font size"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={12}
                  max={32}
                  step={1}
                  value={prefs.readingFontSize || 18}
                  onChange={(e) =>
                    void savePrefPatch({ readingFontSize: Number(e.target.value) })
                  }
                  className="mt-3 h-1.5 w-full cursor-pointer accent-[var(--primary)]"
                />
              </div>

              {/* Line Spacing (16–42 sp with - / tap-to-reset 24 sp / +, slider, and 3 presets) */}
              <div className="mb-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">Line Spacing</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Tap value to reset to 24 sp
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void savePrefPatch({
                          readingLineSpacingSp: Math.max(
                            16,
                            (prefs.readingLineSpacingSp || 24) - 1,
                          ),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--elevated)] hover:bg-[var(--soft-surface)]"
                      title="Decrease line spacing"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void savePrefPatch({
                          readingLineSpacingSp: 24,
                          readingLineHeight: 'NORMAL',
                        })
                      }
                      title="Tap to reset to 24 sp"
                      className="min-w-[62px] rounded-xl bg-[var(--soft-surface)] px-3 py-1.5 text-center text-xs font-bold text-[var(--primary)]"
                    >
                      {prefs.readingLineSpacingSp || 24} sp
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void savePrefPatch({
                          readingLineSpacingSp: Math.min(
                            42,
                            (prefs.readingLineSpacingSp || 24) + 1,
                          ),
                        })
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--elevated)] hover:bg-[var(--soft-surface)]"
                      title="Increase line spacing"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={16}
                  max={42}
                  step={1}
                  value={prefs.readingLineSpacingSp || 24}
                  onChange={(e) => {
                    const sp = Number(e.target.value);
                    const lh = sp <= 22 ? 'COMPACT' : sp >= 27 ? 'RELAXED' : 'NORMAL';
                    void savePrefPatch({ readingLineSpacingSp: sp, readingLineHeight: lh });
                  }}
                  className="mt-3 h-1.5 w-full cursor-pointer accent-[var(--primary)]"
                />
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(
                    [
                      ['COMPACT', 21, 'Compact (21 sp)'],
                      ['NORMAL', 24, 'Normal (24 sp)'],
                      ['RELAXED', 28, 'Relaxed (28 sp)'],
                    ] as const
                  ).map(([key, sp, label]) => {
                    const active = (prefs.readingLineSpacingSp || 24) === sp;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          void savePrefPatch({ readingLineSpacingSp: sp, readingLineHeight: key })
                        }
                        className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                          active
                            ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--surface)]'
                            : 'border-[var(--border)] bg-[var(--elevated)] text-[var(--text-main)] hover:bg-[var(--soft-surface)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reading Width (Narrow / Comfortable / Wide) */}
              <div>
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  Reading Width
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      ['NARROW', 'Narrow'],
                      ['COMFORTABLE', 'Comfortable'],
                      ['WIDE', 'Wide'],
                    ] as const
                  ).map(([key, label]) => {
                    const active = (prefs.readingWidth || 'COMFORTABLE') === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => void savePrefPatch({ readingWidth: key })}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--surface)]'
                            : 'border-[var(--border)] bg-[var(--elevated)] text-[var(--text-main)] hover:bg-[var(--soft-surface)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: ACCOUNT & PRIVATE BOOK LOCK */}
        {activeTab === 'SECURITY' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
                <div className="flex items-center gap-3.5">
                  {user?.photoUrl ? (
                    <img
                      src={user.photoUrl}
                      alt={user.displayName || 'User'}
                      className="h-12 w-12 rounded-full border border-[var(--border)] object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary)] text-lg font-bold text-[var(--surface)]">
                      {(user?.displayName || 'অ').slice(0, 1)}
                    </div>
                  )}
                  <div>
                    <h3 className="serif-font text-lg font-bold">
                      {user?.displayName || 'AKHOR Author'}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {user?.email || 'No email'} • UID: {user?.uid?.slice(0, 10) || '—'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    localStorage.removeItem(WEB_SESSION_TOKEN_KEY);
                    await signOutFirebase();
                    router.replace('/login');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--error)]/40 bg-[var(--error)]/10 px-4 py-2 text-xs font-semibold text-[var(--error)] hover:bg-[var(--error)]/15"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  সাইন আউট
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5" />
                    Default Author Name
                  </span>
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="আপনার লেখক নাম"
                    className="min-w-[220px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2 text-sm outline-none focus:border-[var(--primary)]"
                  />
                  <button
                    type="button"
                    disabled={savingAccount}
                    onClick={() => void saveAuthorName()}
                    className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)] hover:bg-[var(--primary-hover)] disabled:opacity-60"
                  >
                    {savingAccount ? 'Saving...' : 'Update Name'}
                  </button>
                </div>
              </div>
            </section>

            {/* Mobile App Style Workspace & Privacy Card */}
            <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
              <div className="flex items-center justify-between gap-4 p-5">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">Private Lock Mode</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {user?.lockModeEnabled
                        ? 'Active · PIN hides Private shelf in My Library'
                        : 'Inactive · Enable PIN protection for private books'}
                    </p>
                  </div>
                </div>

                {/* Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(user?.lockModeEnabled)}
                  onClick={() =>
                    openPinModal(user?.lockModeEnabled ? 'DISABLE' : 'ENABLE')
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    user?.lockModeEnabled ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      user?.lockModeEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => openPinModal(user?.lockModeEnabled ? 'CHANGE' : 'ENABLE')}
                className="flex w-full items-center justify-between border-t border-[var(--border)] p-5 text-left transition hover:bg-[var(--elevated)]"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">Change Lock PIN</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Update your 4–8 digit Private shelf PIN
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-muted)]" />
              </button>
            </section>
          </div>
        )}

        {/* TAB 3: DEVICE MANAGEMENT */}
        {activeTab === 'DEVICES' && (
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
              <div>
                <h3 className="serif-font text-lg font-bold">Device Management</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  আপনার অ্যাকাউন্ট কোথায় কোথায় লগইন আছে দেখুন। ওয়েব থেকে অন্য ব্রাউজার লগআউট করতে
                  পারবেন (মোবাইল ডিভাইস শুধু অ্যাপ থেকেই রিমুভ করা যাবে)।
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setLoadingDevices(true);
                  try {
                    const res = await fetchDevices();
                    setDevices(res.devices);
                  } finally {
                    setLoadingDevices(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--soft-surface)]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingDevices ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {loadingDevices && devices.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">লোড হচ্ছে...</p>
            ) : devices.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                কোনো অ্যাক্টিভ ডিভাইস পাওয়া যায়নি।
              </p>
            ) : (
              <div className="space-y-3">
                {devices.map((d) => (
                  <div
                    key={d.deviceId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--elevated)] p-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
                        {d.platform === 'ANDROID' ? (
                          <Smartphone className="h-5 w-5" />
                        ) : (
                          <Laptop className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold">{d.deviceName}</span>
                          {d.isCurrent && (
                            <span className="rounded-full bg-[var(--soft-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                              Current Device
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {d.platform} • Last active{' '}
                          {new Date(d.lastActiveAt).toLocaleString('bn-BD')}
                        </p>
                      </div>
                    </div>

                    {d.isCurrent ? null : d.platform === 'ANDROID' ? (
                      <span className="rounded-xl border border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                        Mobile App
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await removeDevice(d.deviceId);
                            setDevices((prev) => prev.filter((x) => x.deviceId !== d.deviceId));
                            showToast(`${d.deviceName} লগআউট করা হয়েছে।`);
                          } catch {
                            showToast('ডিভাইস রিমুভ করতে সমস্যা হয়েছে।');
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--error)]/40 bg-[var(--error)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--error)] hover:bg-[var(--error)]/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Logout / Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Bottom-Right Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-[var(--primary)]/40 bg-[var(--surface)] px-4 py-3 text-xs font-semibold text-[var(--primary)] shadow-xl">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Enable / Disable / Change Lock PIN Popup Modal */}
      {pinModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <form
            onSubmit={handlePinModalSubmit}
            className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl"
          >
            <h3 className="serif-font text-lg font-bold">
              {pinModalMode === 'ENABLE'
                ? 'Private Lock PIN সেট করুন'
                : pinModalMode === 'DISABLE'
                  ? 'Private Lock বন্ধ করুন'
                  : 'Lock PIN পরিবর্তন করুন'}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {pinModalMode === 'DISABLE'
                ? 'লক মোড বন্ধ করতে বর্তমান পিন দিয়ে কনফার্ম করুন।'
                : '৪–৮ ডিজিটের পিন ব্যবহার করুন (অ্যাপ ও ওয়েব উভয়েই কাজ করবে)।'}
            </p>

            <div className="mt-4 space-y-3">
              {(pinModalMode === 'DISABLE' || pinModalMode === 'CHANGE') && (
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  maxLength={8}
                  value={oldPin}
                  onChange={(e) => setOldPin(e.target.value)}
                  placeholder="Current PIN"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
                />
              )}

              {(pinModalMode === 'ENABLE' || pinModalMode === 'CHANGE') && (
                <>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="New PIN (4–8 digits)"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="Confirm New PIN"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
                  />
                </>
              )}
            </div>

            {pinError && <p className="mt-2.5 text-xs text-[var(--error)]">{pinError}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinModalMode(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAccount}
                className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)] disabled:opacity-50"
              >
                {savingAccount ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
