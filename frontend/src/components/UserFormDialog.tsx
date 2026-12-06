import React, { useEffect, useId, useRef, useState } from 'react';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloseIcon from '@mui/icons-material/Close';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { apiClient, extractApiErrorMessage } from '../api/client';
import { MemberStatus, OrganizationRole, UserSummary } from '../types';
import {
  PASSWORD_RULES,
  validateEmail,
  validateFullName,
  validatePasswordComplexity,
} from '../utils/validation';
import { PasswordField } from './PasswordField';

interface UserFormDialogProps {
  open: boolean;
  actorRole: OrganizationRole;
  editingUser: UserSummary | null;
  onClose: () => void;
  onSaved: (user: UserSummary, mode: 'create' | 'edit') => void;
}

type UserFormField = 'fullName' | 'email' | 'password';

export function UserFormDialog({
  open,
  actorRole,
  editingUser,
  onClose,
  onSaved,
}: UserFormDialogProps) {
  const isEdit = Boolean(editingUser);
  const titleId = useId();
  const rulesId = useId();

  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<OrganizationRole>('member');
  const [status, setStatus] = useState<MemberStatus>('active');
  const [password, setPassword] = useState('');

  const [touched, setTouched] = useState<Partial<Record<UserFormField, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<UserFormField, string | null>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      if (editingUser) {
        setFullName(editingUser.fullName);
        setEmail(editingUser.email);
        setRole(editingUser.role);
        setStatus(editingUser.status);
        setPassword('');
      } else {
        setFullName('');
        setEmail('');
        setRole('member');
        setStatus('active');
        setPassword('');
      }
      setTouched({});
      setErrors({});
      setServerError(null);
      setIsSubmitting(false);
    }
  }, [open, editingUser]);

  const validateField = (field: UserFormField, value: string): string | null => {
    switch (field) {
      case 'fullName':
        return validateFullName(value);
      case 'email':
        return validateEmail(value);
      case 'password':
        return validatePasswordComplexity(value, !isEdit);
    }
  };

  const handleBlur = (field: UserFormField, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
  };

  const handleChange = (field: UserFormField, value: string, setter: (v: string) => void) => {
    setter(value);
    if (touched[field] && errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: validateField(field, value) }));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const nextErrors: Record<UserFormField, string | null> = {
      fullName: validateField('fullName', fullName),
      email: validateField('email', email),
      password: validateField('password', password),
    };

    setTouched({ fullName: true, email: true, password: true });
    setErrors(nextErrors);

    if (nextErrors.fullName) {
      fullNameRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEdit && editingUser) {
        const payload: Record<string, unknown> = {
          fullName: fullName.trim(),
          email: email.trim(),
          role,
          status,
        };
        if (password.trim()) {
          payload.password = password;
        }
        const res = await apiClient.patch<{ user: UserSummary }>(`/users/${editingUser.id}`, payload);
        onSaved(res.data.user, 'edit');
      } else {
        const res = await apiClient.post<{ user: UserSummary }>('/users', {
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          role,
          status,
        });
        onSaved(res.data.user, 'create');
      }
      onClose();
    } catch (err) {
      setServerError(
        extractApiErrorMessage(err, isEdit ? 'Failed to update user.' : 'Failed to create user.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const availableRoles: OrganizationRole[] =
    actorRole === 'owner' ? ['owner', 'admin', 'agent', 'member'] : ['admin', 'agent', 'member'];

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id={titleId} sx={{ pr: 6 }}>
        {isEdit ? 'Edit organization user' : 'Add user to organization'}
        <IconButton
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          disabled={isSubmitting}
          sx={{ position: 'absolute', right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogContent dividers>
          <Stack spacing={2.25}>
            {serverError && (
              <Alert severity="error" role="alert">
                {serverError}
              </Alert>
            )}

            <TextField
              inputRef={fullNameRef}
              autoFocus
              id="user-form-full-name"
              name="fullName"
              label="Full name"
              required
              fullWidth
              autoComplete="name"
              value={fullName}
              onChange={(e) => handleChange('fullName', e.target.value, setFullName)}
              onBlur={() => handleBlur('fullName', fullName)}
              error={Boolean(touched.fullName && errors.fullName)}
              helperText={touched.fullName && errors.fullName ? errors.fullName : undefined}
            />

            <TextField
              inputRef={emailRef}
              id="user-form-email"
              name="email"
              label="Email address"
              type="email"
              required
              fullWidth
              autoComplete="email"
              value={email}
              onChange={(e) => handleChange('email', e.target.value, setEmail)}
              onBlur={() => handleBlur('email', email)}
              error={Boolean(touched.email && errors.email)}
              helperText={touched.email && errors.email ? errors.email : undefined}
              slotProps={{
                htmlInput: {
                  spellCheck: false,
                  autoCapitalize: 'none',
                },
              }}
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <FormControl fullWidth>
                <InputLabel id="user-role-label">Role</InputLabel>
                <Select
                  labelId="user-role-label"
                  id="user-role-select"
                  label="Role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as OrganizationRole)}
                >
                  {availableRoles.map((r) => (
                    <MenuItem key={r} value={r}>
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth>
                <InputLabel id="user-status-label">Status</InputLabel>
                <Select
                  labelId="user-status-label"
                  id="user-status-select"
                  label="Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as MemberStatus)}
                >
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="invited">Invited</MenuItem>
                  <MenuItem value="suspended">Suspended</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            <Box>
              <Box
                id={rulesId}
                sx={{
                  mb: 1,
                  p: 1.5,
                  borderRadius: 1.5,
                  bgcolor: 'grey.50',
                  border: '1px solid',
                  borderColor: touched.password && errors.password ? 'error.light' : 'divider',
                }}
              >
                <Typography variant="caption" fontWeight={600} color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                  {isEdit ? 'Optional password reset requirements' : 'Password requirements'}
                </Typography>
                <Box
                  component="ul"
                  sx={{
                    listStyle: 'none',
                    p: 0,
                    m: 0,
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                    gap: 0.5,
                  }}
                >
                  {PASSWORD_RULES.map((rule) => {
                    const met = password.length > 0 && rule.test(password);
                    return (
                      <Box
                        component="li"
                        key={rule.id}
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 0.75,
                          fontSize: '0.75rem',
                          color: met ? 'success.main' : 'text.secondary',
                        }}
                      >
                        {met ? (
                          <CheckCircleOutlineIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                        ) : (
                          <RadioButtonUncheckedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                        )}
                        <span>{rule.label}</span>
                      </Box>
                    );
                  })}
                </Box>
              </Box>

              <PasswordField
                inputRef={passwordRef}
                id="user-form-password"
                name="password"
                label={isEdit ? 'New password (leave blank to keep current)' : 'Temporary password'}
                required={!isEdit}
                fullWidth
                autoCompleteValue="new-password"
                value={password}
                onChange={(e) => handleChange('password', e.target.value, setPassword)}
                onBlur={() => handleBlur('password', password)}
                error={Boolean(touched.password && errors.password)}
                helperText={touched.password && errors.password ? errors.password : undefined}
                slotProps={{
                  htmlInput: {
                    'aria-describedby': rulesId,
                  },
                }}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create user'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
