const PBKDF2_ITERATIONS = 120_000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return null;
    out[i] = byte;
  }
  return out;
}

async function pbkdf2Derive(
  salt: Uint8Array,
  pin: string,
  iterations: number,
  hash: 'SHA-256' | 'SHA-1',
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash,
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPinPbkdf2(pin: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const digest = await pbkdf2Derive(salt, pin, PBKDF2_ITERATIONS, 'SHA-256');
  return `pbkdf2_sha256:${PBKDF2_ITERATIONS}:${toHex(salt)}:${toHex(digest)}`;
}

export async function verifyPinPbkdf2(pin: string, stored?: string | null): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split(':');
  if (parts.length === 4 && (parts[0] === 'pbkdf2_sha256' || parts[0] === 'pbkdf2_sha1')) {
    const iterations = Number.parseInt(parts[1], 10);
    if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 500_000) {
      return false;
    }
    const salt = hexToBytes(parts[2]);
    const expected = hexToBytes(parts[3]);
    if (!salt || !expected) return false;
    const hash = parts[0] === 'pbkdf2_sha256' ? 'SHA-256' : 'SHA-1';
    const actual = await pbkdf2Derive(salt, pin, iterations, hash);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) {
      diff |= actual[i] ^ expected[i];
    }
    return diff === 0;
  }
  return false;
}
