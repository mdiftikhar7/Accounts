import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  AuthAccessError,
  authenticateWithGoogle,
  getUserForCustomToken,
  type DbUser,
} from '../db/users.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';
import { hasAnyPermission, type PermissionKey } from '../rbac/permissions.ts';

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUser;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    if (token.startsWith('ftx.')) {
      const payload = verifySessionToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Session is invalid or expired. Please sign in again.' });
        return;
      }

      const dbUser = await getUserForCustomToken(payload.userId, payload.tokenVersion);
      if (!dbUser) {
        res.status(401).json({ error: 'Session revoked or account disabled. Please sign in again.' });
        return;
      }

      req.dbUser = dbUser;
      next();
      return;
    }

    const decodedToken = await adminAuth.verifyIdToken(token);
    const dbUser = await authenticateWithGoogle(
      decodedToken.uid,
      decodedToken.email || '',
      decodedToken.name || null,
      decodedToken.picture || null
    );

    req.user = decodedToken;
    req.dbUser = dbUser;
    next();
  } catch (error) {
    if (error instanceof AuthAccessError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('[Auth middleware verification failed]:', error);
    res.status(401).json({ error: 'Session is invalid or expired. Please sign in again.' });
  }
}

export function requirePermissions(...required: PermissionKey[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const dbUser = req.dbUser;
    if (!dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!dbUser.isActive) {
      res.status(403).json({ error: 'Your account has been suspended.' });
      return;
    }
    if (!hasAnyPermission(dbUser.permissions, required)) {
      res.status(403).json({
        error: 'Access denied: your role does not grant permission for this action.',
      });
      return;
    }
    next();
  };
}
