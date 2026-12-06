import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import * as usersService from '../services/users.service.js';

const roleEnum = z.enum(['owner', 'admin', 'agent', 'member']);
const statusEnum = z.enum(['active', 'invited', 'suspended']);

const passwordPolicy = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[\W_]/, 'Password must include at least one special character');

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().trim().email('Valid email address is required').max(191),
  password: passwordPolicy,
  role: roleEnum.default('member'),
  status: statusEnum.default('active'),
});

const updateUserSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(150).optional(),
    email: z.string().trim().email('Valid email address is required').max(191).optional(),
    role: roleEnum.optional(),
    status: statusEnum.optional(),
    password: passwordPolicy.optional().or(z.literal('')),
  })
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.email !== undefined ||
      data.role !== undefined ||
      data.status !== undefined ||
      (data.password !== undefined && data.password !== ''),
    { message: 'At least one field must be provided to update' }
  );

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  role: roleEnum.optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
  status: statusEnum.optional().or(z.literal('')).transform((v) => (v === '' ? undefined : v)),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const router = Router();

router.use(requireAuth);

router.get('/', async (req: Request, res: Response, next) => {
  try {
    const parsedQuery = listQuerySchema.parse(req.query);
    const result = await usersService.listOrganizationUsers(req.auth!.organizationId, parsedQuery);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: Request, res: Response, next) => {
  try {
    const user = await usersService.getOrganizationUser(
      req.auth!.organizationId,
      String(req.params.id)
    );
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireRole('owner', 'admin'),
  validateBody(createUserSchema),
  async (req: Request, res: Response, next) => {
    try {
      const user = await usersService.createOrganizationUser(
        req.auth!.organizationId,
        req.auth!.role,
        req.body
      );
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  requireRole('owner', 'admin'),
  validateBody(updateUserSchema),
  async (req: Request, res: Response, next) => {
    try {
      const user = await usersService.updateOrganizationUser(
        req.auth!.organizationId,
        req.auth!.userId,
        req.auth!.role,
        String(req.params.id),
        req.body
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireRole('owner', 'admin'),
  async (req: Request, res: Response, next) => {
    try {
      await usersService.deleteOrganizationUser(
        req.auth!.organizationId,
        req.auth!.userId,
        req.auth!.role,
        String(req.params.id)
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;
