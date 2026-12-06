import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import * as authService from '../services/auth.service.js';

export const REFRESH_COOKIE_NAME = 'ts_refresh_token';

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api',
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api',
  });
}

const passwordPolicy = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[\W_]/, 'Password must include at least one special character');

const signupSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().trim().email('Valid email address is required').max(191),
  password: passwordPolicy,
  organizationName: z.string().trim().min(2, 'Organization name is required').max(150),
  organizationSlug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]*$/i, 'Slug may only contain letters, numbers, and hyphens')
    .max(120)
    .optional()
    .or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(1, 'Password is required'),
  organizationSlug: z.string().trim().max(160).optional(),
});

const router = Router();

router.post('/signup', validateBody(signupSchema), async (req: Request, res: Response, next) => {
  try {
    const result = await authService.signup(req.body);
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
      organizations: result.organizations,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req: Request, res: Response, next) => {
  try {
    const result = await authService.login(req.body);
    setRefreshCookie(res, result.refreshToken);
    res.json({
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
      organizations: result.organizations,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req: Request, res: Response, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await authService.refreshSession(rawToken || '');
    setRefreshCookie(res, result.refreshToken);
    res.json({
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
      organizations: result.organizations,
    });
  } catch (err) {
    clearRefreshCookie(res);
    next(err);
  }
});

router.post('/logout', async (req: Request, res: Response, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(rawToken);
    clearRefreshCookie(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: Request, res: Response, next) => {
  try {
    const profile = await authService.getCurrentProfile(req.auth!.userId, req.auth!.organizationId);
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

export default router;
