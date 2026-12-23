import * as crypto from 'node:crypto';

export interface AdminJwtPayload {
  sub?: number | string;
  username?: string;
  role?: string;
  iat?: number;
  exp?: number;
}

function decodeBase64Url(input: string): Buffer | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    return Buffer.from(padded, 'base64');
  } catch {
    return null;
  }
}

export function verifyAdminBearerToken(
  authHeader: string | undefined,
  secret: string,
): AdminJwtPayload | null {
  if (!authHeader) return null;

  const match = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/.exec(
    authHeader.trim(),
  );
  if (!match) return null;

  const token = match[1];
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSig] = parts;
  const headerBuf = decodeBase64Url(encodedHeader);
  const payloadBuf = decodeBase64Url(encodedPayload);
  const sigBuf = decodeBase64Url(encodedSig);
  if (!headerBuf || !payloadBuf || !sigBuf) return null;

  let header: { alg?: string; typ?: string };
  let payload: AdminJwtPayload;
  try {
    header = JSON.parse(headerBuf.toString('utf8'));
    payload = JSON.parse(payloadBuf.toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'HS256') return null;

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(signingInput)
    .digest();

  if (sigBuf.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedSig)) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === 'number' && payload.exp <= nowSec) {
    return null;
  }

  if (payload.role !== 'admin') return null;

  return payload;
}