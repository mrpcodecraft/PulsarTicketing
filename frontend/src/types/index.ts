export type OrganizationRole = 'owner' | 'admin' | 'agent' | 'member';
export type MemberStatus = 'active' | 'invited' | 'suspended';
export type OrganizationPlan = 'free' | 'pro' | 'enterprise';
export type OrganizationStatus = 'active' | 'suspended';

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

export interface AuthResponse {
  accessToken: string;
  user: UserSummary;
  organization: OrganizationSummary;
  organizations: OrganizationSummary[];
}

export interface OrganizationDetailsResponse {
  organization: OrganizationSummary;
  stats: {
    totalMembers: number;
    activeMembers: number;
    invitedMembers: number;
    suspendedMembers: number;
  };
}

export interface PaginatedUsersResponse {
  items: UserSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[]>;
  };
}
