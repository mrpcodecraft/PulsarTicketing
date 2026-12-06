import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getUserOrganizations } from '../services/auth.service.js';
import {
  createOrganizationForUser,
  getCurrentOrganizationDetails,
  switchOrganization,
  updateCurrentOrganization,
} from '../services/organization.service.js';
import { setRefreshCookie } from './auth.routes.js';

const createOrgSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(150),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug must be at least 2 characters')
    .max(160)
    .regex(/^[a-zA-Z0-9-]+$/, 'Slug can only contain letters, numbers, and hyphens')
    .optional(),
});

const updateOrgSchema = z
  .object({
    name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(150).optional(),
    slug: z
      .string()
      .trim()
      .min(2, 'Slug must be at least 2 characters')
      .max(160)
      .regex(/^[a-zA-Z0-9-]+$/, 'Slug can only contain letters, numbers, and hyphens')
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.slug !== undefined, {
    message: 'At least one field (name or slug) must be provided',
  });

const router = Router();

router.use(requireAuth);

router.get('/', async (req: Request, res: Response, next) => {
  try {
    const organizations = await getUserOrganizations(req.auth!.userId);
    res.status(200).json({ organizations });
  } catch (err) {
    next(err);
  }
});

router.get('/current', async (req: Request, res: Response, next) => {
  try {
    const details = await getCurrentOrganizationDetails(req.auth!);
    res.status(200).json(details);
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(createOrgSchema), async (req: Request, res: Response, next) => {
  try {
    const result = await createOrganizationForUser(req.auth!, req.body);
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

router.patch(
  '/current',
  requireRole('owner', 'admin'),
  validateBody(updateOrgSchema),
  async (req: Request, res: Response, next) => {
    try {
      const organization = await updateCurrentOrganization(req.auth!, req.body);
      res.status(200).json({ organization });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:id/switch', async (req: Request, res: Response, next) => {
  try {
    const result = await switchOrganization(req.auth!, req.params.id);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({
      accessToken: result.accessToken,
      user: result.user,
      organization: result.organization,
      organizations: result.organizations,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
