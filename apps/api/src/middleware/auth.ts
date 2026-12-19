import type { NextFunction, Request, Response } from 'express';
import { createPublicSupabaseClient } from '../config/supabase.js';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      accessToken?: string;
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authorizationHeader = req.headers.authorization;
  if (!authorizationHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization Bearer token.' });
    return;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty Authorization Bearer token.' });
    return;
  }

  try {
    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired Supabase session token.' });
      return;
    }

    req.authUser = {
      id: data.user.id,
      email: data.user.email ?? null,
    };
    req.accessToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authorizationHeader = req.headers.authorization;
  if (!authorizationHeader?.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const supabase = createPublicSupabaseClient();
    const { data } = await supabase.auth.getUser(token);
    if (data.user) {
      req.authUser = {
        id: data.user.id,
        email: data.user.email ?? null,
      };
      req.accessToken = token;
    }
  } catch {
    // Gracefully treat invalid optional token as guest
  }
  next();
}
