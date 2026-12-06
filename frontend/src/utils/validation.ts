export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { id: 'lower', label: 'One lowercase letter', test: (v: string) => /[a-z]/.test(v) },
  { id: 'number', label: 'One number', test: (v: string) => /[0-9]/.test(v) },
  { id: 'special', label: 'One special character', test: (v: string) => /[\W_]/.test(v) },
] as const;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Enter a valid email address (for example, name@company.com).';
  }
  return null;
}

export function validatePasswordComplexity(password: string, required = true): string | null {
  if (!password) {
    return required ? 'Password is required.' : null;
  }
  const failed = PASSWORD_RULES.some((rule) => !rule.test(password));
  if (failed) {
    return 'Password does not meet all the requirements listed above.';
  }
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  return null;
}

export function validateOrganizationName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Organization name is required.';
  if (trimmed.length < 2) return 'Organization name must be at least 2 characters.';
  return null;
}

export function validateSlug(slug: string, required = false): string | null {
  const trimmed = slug.trim();
  if (!trimmed) {
    return required ? 'Organization slug is required.' : null;
  }
  if (trimmed.length < 2) {
    return 'Slug must be at least 2 characters.';
  }
  if (!/^[a-z0-9-]+$/i.test(trimmed)) {
    return 'Slug may only contain letters, numbers, and hyphens.';
  }
  return null;
}
