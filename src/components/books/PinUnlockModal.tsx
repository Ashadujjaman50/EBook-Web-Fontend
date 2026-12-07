'use client';

import { Lock } from 'lucide-react';
import { useState } from 'react';
import { verifyPinPbkdf2 } from '@/lib/crypto';

export function PinUnlockModal({
  title = 'Private Shelf আনলক করুন',
  description = 'লক করা বইগুলো দেখতে আপনার ৪–৮ ডিজিটের সিকিউরিটি পিন দিন।',
  storedPinHash,
  onUnlocked,
  onClose,
}: {
  title?: string;
  description?: string;
  storedPinHash?: string | null;
  onUnlocked: () => void;
  onClose: () => void;
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!storedPinHash) {
      onUnlocked();
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      const ok = await verifyPinPbkdf2(pin.trim(), storedPinHash);
      if (ok) {
        onUnlocked();
      } else {
        setError('ভুল পিন দিয়েছেন। আবার চেষ্টা করুন।');
      }
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--soft-surface)] text-[var(--primary)]">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h3 className="serif-font text-base font-bold">{title}</h3>
            <p className="text-xs text-[var(--text-muted)]">{description}</p>
          </div>
        </div>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="পিন লিখুন"
          className="mt-4 w-full rounded-xl border border-[var(--border)] bg-[var(--elevated)] px-4 py-2.5 text-center text-base tracking-[0.3em] outline-none focus:border-[var(--primary)]"
        />

        {error && <p className="mt-2 text-xs text-[var(--error)]">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={verifying || pin.trim().length < 4}
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--surface)] disabled:opacity-50"
          >
            {verifying ? 'যাচাই হচ্ছে...' : 'আনলক করুন'}
          </button>
        </div>
      </form>
    </div>
  );
}
