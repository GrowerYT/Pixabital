import type { NextFunction, Request, Response } from 'express';
import {
  isSupabaseAdminConfigured,
  verifySupabaseAccessToken,
  type VerifiedSupabaseIdentity,
} from '../lib/supabaseAdmin.ts';

export interface AuthRequest extends Request {
  user?: VerifiedSupabaseIdentity;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  if (!isSupabaseAdminConfigured()) {
    res.status(503).json({
      error: 'Supabase Auth is not configured on the Official Server host.',
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  const identity = await verifySupabaseAccessToken(token);
  if (!identity) {
    res.status(401).json({ error: 'Unauthorized: Invalid Supabase access token' });
    return;
  }

  req.user = identity;
  next();
};
