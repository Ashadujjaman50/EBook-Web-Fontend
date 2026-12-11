'use client';

import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import {
  createOrRefreshSession,
  createQrLoginSession,
  getQrLoginStatus,
  rotateWebDeviceId,
  WEB_SESSION_TOKEN_KEY,
} from '@/lib/api/client';
import { signInWithGooglePopup } from '@/lib/firebase';
import { useAkhorStore } from '@/store/useAkhorStore';

export default function LoginPage() {
  const router = useRouter();
  const user = useAkhorStore((s) => s.user);
  const setSession = useAkhorStore((s) => s.setSession);

  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrSession, setQrSession] = useState<{
    sessionId: string;
    qrToken: string;
    expiresAt: number;
  } | null>(null);
  const [qrSecondsLeft, setQrSecondsLeft] = useState(90);

  useEffect(() => {
    if (user) {
      router.replace('/');
    }
  }, [router, user]);

  const initQrSession = useCallback(async () => {
    try {
      const created = await createQrLoginSession();
      setQrSession(created);
      setQrSecondsLeft(Math.max(1, Math.round((created.expiresAt - Date.now()) / 1000)));
    } catch {
      // ignore transient network error
    }
  }, []);

  useEffect(() => {
    void initQrSession();
  }, [initQrSession]);

  useEffect(() => {
    if (!qrSession) return;
    const countdown = setInterval(() => {
      const secs = Math.max(0, Math.round((qrSession.expiresAt - Date.now()) / 1000));
      setQrSecondsLeft(secs);
      if (secs <= 0) {
        void initQrSession();
      }
    }, 1000);

    const poller = setInterval(async () => {
      try {
        const res = await getQrLoginStatus(qrSession.sessionId);
        if (res.status === 'APPROVED' && res.webToken && res.user) {
          rotateWebDeviceId();
          localStorage.setItem(WEB_SESSION_TOKEN_KEY, res.webToken);
          try {
            const session = await createOrRefreshSession(res.webToken);
            setSession(session.user, session.preferences);
          } catch {
            setSession(res.user, res.preferences || null);
          }
          router.replace('/');
        } else if (res.status === 'EXPIRED') {
          void initQrSession();
        }
      } catch {
        // retry next tick
      }
    }, 2000);

    return () => {
      clearInterval(countdown);
      clearInterval(poller);
    };
  }, [initQrSession, qrSession, router, setSession]);

  const qrPayload = useMemo(
    () =>
      qrSession
        ? JSON.stringify({
            type: 'AKHOR_WEB_LOGIN',
            sessionId: qrSession.sessionId,
            qrToken: qrSession.qrToken,
          })
        : 'AKHOR_LOADING',
    [qrSession],
  );

  async function handleGoogleLogin() {
    setErrorMsg(null);
    setLoadingGoogle(true);
    try {
      rotateWebDeviceId();
      const { idToken } = await signInWithGooglePopup();
      const session = await createOrRefreshSession(idToken);
      setSession(session.user, session.preferences);
      router.replace('/');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google সাইন-ইন ব্যর্থ হয়েছে।';
      setErrorMsg(message);
    } finally {
      setLoadingGoogle(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-10 text-[var(--text-main)]">
      <div className="mb-8 flex items-center gap-3">
        <img
          src="/assets/brand/akhor-logo.png"
          alt="AKHOR Logo"
          className="h-12 w-12 rounded-xl object-cover shadow-sm"
        />
        <div>
          <h1 className="serif-font text-2xl font-bold leading-tight">অক্ষর ওয়েব স্টুডিও</h1>
          <p className="text-sm text-[var(--text-muted)]">
            নিজের লেখা, নিজের পৃথিবী • Google Docs স্টাইল রাইটিং ও রিডার
          </p>
        </div>
      </div>

      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] md:grid-cols-2">
        {/* Left: Google Sign-In */}
        <div className="flex flex-col justify-between p-8 md:border-r md:border-[var(--border)]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--soft-surface)] px-3 py-1 text-xs font-semibold text-[var(--primary)]">
              <Sparkles className="h-3.5 w-3.5" />
              সক্রিয় লগইন (Google Account)
            </span>

            <h2 className="serif-font mt-4 text-2xl font-bold">আপনার অ্যাকাউন্টে প্রবেশ করুন</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
              মোবাইল AKHOR অ্যাপের একই Google অ্যাকাউন্ট দিয়ে সাইন-ইন করলে আপনার সব বই, চ্যাপ্টার ও
              ছবি সরাসরি ক্লাউড থেকে লোড হবে।
            </p>

            <div className="mt-6 space-y-2.5 text-sm text-[var(--text-muted)]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                <span>সম্পূর্ণ Online-Only লাইভ PostgreSQL সিঙ্ক</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                <span>Firebase Auth ও S3 মিডিয়া স্টোরেজ সুরক্ষিত</span>
              </div>
            </div>
          </div>

          <div className="mt-8">
            {errorMsg && (
              <div className="mb-4 rounded-xl border border-[var(--error)]/30 bg-[var(--error)]/10 px-4 py-3 text-xs text-[var(--error)]">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loadingGoogle}
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-[var(--primary)] px-5 py-3.5 text-sm font-semibold text-[var(--surface)] transition hover:bg-[var(--primary-hover)] disabled:opacity-60"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                />
              </svg>
              <span>{loadingGoogle ? 'সাইন-ইন হচ্ছে...' : 'Google দিয়ে সাইন-ইন করুন'}</span>
            </button>
          </div>
        </div>

        {/* Right: Live QR Code Scan Login */}
        <div className="flex flex-col items-center justify-between bg-[var(--elevated)] p-8 text-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
              <Smartphone className="h-3.5 w-3.5" />
              QR Code Scan (Mobile Link)
            </span>
            <h3 className="serif-font mt-3 text-xl font-bold">মোবাইল অ্যাপ দিয়ে স্ক্যান করুন</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
              মোবাইল AKHOR অ্যাপের <strong>Settings → Link Web</strong> থেকে নিচের QR কোডটি স্ক্যান
              করলেই অটোমেটিক লগইন হয়ে যাবে।
            </p>
          </div>

          <div className="my-5 rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm">
            <QRCodeSVG value={qrPayload} size={172} level="M" fgColor="#252B26" bgColor="#FFFFFF" />
          </div>

          <div className="w-full space-y-2">
            <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs text-[var(--text-muted)]">
              <span>কোড মেয়াদ: {qrSecondsLeft} সেকেন্ড</span>
              <button
                type="button"
                onClick={() => void initQrSession()}
                className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                রিফ্রেশ
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
