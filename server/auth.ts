import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import { getDb } from './db';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const SESSION_COOKIE_NAME = 'jamia_admin_session';

function getSessionSecret(): string {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  return EPHEMERAL_SESSION_SECRET;
}

function getNormalizedEnvPasscode(): string {
  let raw = (process.env.ADMIN_PASSCODE || '').trim();
  // Defensively unwrap accidental outer quotes when configured via hosting dashboards
  if (
    (raw.startsWith('"') && raw.endsWith('"') && raw.length >= 2) ||
    (raw.startsWith("'") && raw.endsWith("'") && raw.length >= 2)
  ) {
    raw = raw.slice(1, -1).trim();
  }
  return raw;
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function verifyScrypt(passcode: string, salt: string, storedHashHex: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64);
  const stored = Buffer.from(storedHashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface TokenPayload {
  sub: 'mosque_admin';
  iat: number;
  exp: number;
  jti: string;
}

function signAdminToken(): { token: string; expiresAt: string } {
  const now = Date.now();
  const payload: TokenPayload = {
    sub: 'mosque_admin',
    iat: now,
    exp: now + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(payload.exp).toISOString(),
  };
}

export function verifyAdminToken(token: string | undefined | null): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  if (!constantTimeEquals(sig, expectedSig)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (payload.sub !== 'mosque_admin' || typeof payload.exp !== 'number') {
      return null;
    }
    if (Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return Boolean(req.secure || forwardedProto.split(',')[0]?.trim() === 'https');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secureAttrs = isSecureRequest(req)
    ? '; Secure; SameSite=None; Partitioned'
    : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${SESSION_TTL_SECONDS}; HttpOnly${secureAttrs}`
  );
}

function clearSessionCookie(req: Request, res: Response): void {
  const secureAttrs = isSecureRequest(req)
    ? '; Secure; SameSite=None; Partitioned'
    : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly${secureAttrs}`
  );
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header || typeof header !== 'string') return out;
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function extractAuthFromRequest(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) {
      return { token: bearer, viaCookie: false };
    }
  }
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function passesCookieCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const xrw = String(req.headers['x-requested-with'] || '');
  if (xrw === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const expectedHost =
    (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
    req.headers.host ||
    '';
  if (origin && expectedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === expectedHost) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function getAdminAuthStatus(): { configured: boolean; source: 'env' | 'db' | 'unconfigured' } {
  const envPass = getNormalizedEnvPasscode();
  if (envPass && envPass.length >= 6) {
    return { configured: true, source: 'env' };
  }
  try {
    const db = getDb();
    const row = db
      .prepare('SELECT id FROM admin_credentials WHERE id = 1')
      .get() as { id: number } | undefined;
    if (row) {
      return { configured: true, source: 'db' };
    }
  } catch (err) {
    console.error('[Auth] Unable to read admin_credentials from SQLite:', err);
  }
  return { configured: false, source: 'unconfigured' };
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractAuthFromRequest(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please log in to the Admin Portal.',
    });
  }
  if (viaCookie && !passesCookieCsrfCheck(req)) {
    return res.status(403).json({
      success: false,
      error: 'Cross-site request validation failed.',
    });
  }
  const verified = verifyAdminToken(token);
  if (!verified) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired admin session. Please log in again.',
    });
  }
  (req as any).adminSession = verified;
  return next();
}

export function isRequestAdminAuthenticated(req: Request): boolean {
  const { token } = extractAuthFromRequest(req);
  if (!token) return false;
  return Boolean(verifyAdminToken(token));
}

export function registerAdminAuthRoutes(app: Express) {
  // Prevent any proxy/CDN caching of admin authentication endpoints
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  });

  // Check whether admin passcode is configured & restore active HttpOnly cookie session
  app.get('/api/admin/auth/status', (req, res) => {
    const status = getAdminAuthStatus();
    const { token } = extractAuthFromRequest(req);
    const verified = verifyAdminToken(token);
    res.json({
      success: true,
      configured: status.configured,
      source: status.source,
      isAuthenticated: Boolean(verified),
      ...(verified && token
        ? {
            token,
            expiresAt: new Date(verified.exp).toISOString(),
          }
        : {}),
    });
  });

  // First-run passcode configuration (only works when neither env var nor DB credential exists)
  app.post('/api/admin/auth/setup', (req, res) => {
    const status = getAdminAuthStatus();
    if (status.configured) {
      return res.status(409).json({
        success: false,
        error: 'Admin passcode is already configured.',
      });
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Passcode must be at least 8 characters long.',
      });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passcodeHash = hashPasscode(passcode, salt);
    const db = getDb();
    db.prepare(
      `INSERT INTO admin_credentials (id, passcode_hash, salt, updated_at)
       VALUES (1, ?, ?, ?)`
    ).run(passcodeHash, salt, new Date().toISOString());

    const { token, expiresAt } = signAdminToken();
    setSessionCookie(req, res, token);
    return res.status(201).json({
      success: true,
      token,
      expiresAt,
      message: 'Admin passcode configured and session unlocked.',
    });
  });

  // Admin Login
  app.post('/api/admin/auth/login', (req, res) => {
    const status = getAdminAuthStatus();
    if (!status.configured) {
      return res.status(409).json({
        success: false,
        needsSetup: true,
        error: 'Admin passcode has not been configured yet.',
      });
    }

    const rawPasscode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const trimmedPasscode = rawPasscode.trim();
    if (!trimmedPasscode) {
      return res.status(400).json({
        success: false,
        error: 'Passcode is required.',
      });
    }

    let valid = false;
    if (status.source === 'env') {
      const envPass = getNormalizedEnvPasscode();
      valid =
        constantTimeEquals(rawPasscode, envPass) ||
        constantTimeEquals(trimmedPasscode, envPass);
    } else {
      const db = getDb();
      const cred = db
        .prepare('SELECT passcode_hash, salt FROM admin_credentials WHERE id = 1')
        .get() as { passcode_hash: string; salt: string } | undefined;
      if (cred) {
        valid =
          verifyScrypt(rawPasscode, cred.salt, cred.passcode_hash) ||
          verifyScrypt(trimmedPasscode, cred.salt, cred.passcode_hash);
      }
    }

    if (!valid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid admin passcode.',
      });
    }

    const { token, expiresAt } = signAdminToken();
    setSessionCookie(req, res, token);
    return res.json({
      success: true,
      token,
      expiresAt,
    });
  });

  // Admin Logout - clears HttpOnly session cookie
  app.post('/api/admin/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    return res.json({
      success: true,
      message: 'Signed out cleanly.',
    });
  });

  // Change passcode (only when DB-managed; if ADMIN_PASSCODE env is set, instruct user to update env var)
  app.post('/api/admin/auth/change-passcode', requireAdminAuth, (req, res) => {
    const status = getAdminAuthStatus();
    if (status.source === 'env') {
      return res.status(400).json({
        success: false,
        error: 'Passcode is managed by the ADMIN_PASSCODE environment variable on the server.',
      });
    }
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    if (newPasscode.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New passcode must be at least 8 characters long.',
      });
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passcodeHash = hashPasscode(newPasscode, salt);
    const db = getDb();
    db.prepare(
      `UPDATE admin_credentials SET passcode_hash = ?, salt = ?, updated_at = ? WHERE id = 1`
    ).run(passcodeHash, salt, new Date().toISOString());

    return res.json({
      success: true,
      message: 'Admin passcode updated.',
    });
  });
}
