export type OrganizationRole = 'owner' | 'admin' | 'agent' | 'member';
export type MemberStatus = 'active' | 'invited' | 'suspended';
export type OrganizationPlan = 'free' | 'pro' | 'enterprise';
export type OrganizationStatus = 'active' | 'suspended';

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  role: OrganizationRole;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  plan: OrganizationPlan;
  status: OrganizationStatus;
  role: OrganizationRole;
  memberStatus: MemberStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  role: OrganizationRole;
  status: MemberStatus;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AccessTokenPayload {
  sub: string;
  orgId: string;
  role: OrganizationRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  orgId: string;
  jti: string;
  type: 'refresh';
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
