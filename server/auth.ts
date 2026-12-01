import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import { getDb } from './db';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

function getSessionSecret(): string {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  return EPHEMERAL_SESSION_SECRET;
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

export function getAdminAuthStatus(): { configured: boolean; source: 'env' | 'db' | 'unconfigured' } {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length >= 6) {
    return { configured: true, source: 'env' };
  }
  const db = getDb();
  const row = db
    .prepare('SELECT id FROM admin_credentials WHERE id = 1')
    .get() as { id: number } | undefined;
  if (row) {
    return { configured: true, source: 'db' };
  }
  return { configured: false, source: 'unconfigured' };
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please log in to the Admin Portal.',
    });
  }
  const token = authHeader.slice('Bearer '.length).trim();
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
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  return Boolean(verifyAdminToken(authHeader.slice('Bearer '.length).trim()));
}

export function registerAdminAuthRoutes(app: Express) {
  // Check whether admin passcode is configured (via ADMIN_PASSCODE env or first-run setup)
  app.get('/api/admin/auth/status', (req, res) => {
    const status = getAdminAuthStatus();
    const isAuthenticated = isRequestAdminAuthenticated(req);
    res.json({
      success: true,
      configured: status.configured,
      source: status.source,
      isAuthenticated,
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

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!passcode) {
      return res.status(400).json({
        success: false,
        error: 'Passcode is required.',
      });
    }

    let valid = false;
    if (status.source === 'env') {
      const envPass = (process.env.ADMIN_PASSCODE || '').trim();
      valid = constantTimeEquals(passcode, envPass);
    } else {
      const db = getDb();
      const cred = db
        .prepare('SELECT passcode_hash, salt FROM admin_credentials WHERE id = 1')
        .get() as { passcode_hash: string; salt: string } | undefined;
      if (cred) {
        valid = verifyScrypt(passcode, cred.salt, cred.passcode_hash);
      }
    }

    if (!valid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid admin passcode.',
      });
    }

    const { token, expiresAt } = signAdminToken();
    return res.json({
      success: true,
      token,
      expiresAt,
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
