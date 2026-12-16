import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getUserByUid } from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: Awaited<ReturnType<typeof getUserByUid>>;
}

/**
 * Verifies the Firebase ID Token sent via Authorization: Bearer <token>.
 */
export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error: unknown) {
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    if (errCode.includes('id-token-expired')) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

/**
 * Enforces verified Administrator privileges backed by PostgreSQL user roles.
 * Must always run after requireAuth.
 */
export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const dbUser = await getUserByUid(req.user.uid);
    if (!dbUser || dbUser.role !== 'admin') {
      res.status(403).json({
        error: 'Unauthorized access. Administrator privileges are required for this resource.',
      });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('Error checking administrator authorization:', error);
    res.status(500).json({ error: 'Unable to verify authorization status.' });
  }
};
