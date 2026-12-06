import React, { useEffect, useId, useRef, useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
} from '@mui/material';
import { extractApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { validateOrganizationName, validateSlug } from '../utils/validation';

interface CreateOrgDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (orgName: string) => void;
}

export function CreateOrgDialog({ open, onClose, onCreated }: CreateOrgDialogProps) {
  const { createOrganization } = useAuth();
  const titleId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const slugRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [touched, setTouched] = useState<{ name?: boolean; slug?: boolean }>({});
  const [errors, setErrors] = useState<{ name?: string | null; slug?: string | null }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setSlug('');
      setTouched({});
      setErrors({});
      setServerError(null);
      setIsSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setServerError(null);

    const nameError = validateOrganizationName(name);
    const slugError = validateSlug(slug, false);
    setTouched({ name: true, slug: true });
    setErrors({ name: nameError, slug: slugError });

    if (nameError) {
      nameRef.current?.focus();
      return;
    }
    if (slugError) {
      slugRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createOrganization({
        name: name.trim(),
        slug: slug.trim() || undefined,
      });
      onCreated?.(created.name);
      onClose();
    } catch (err) {
      setServerError(extractApiErrorMessage(err, 'Failed to create organization.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle id={titleId} sx={{ pr: 6 }}>
        Create new organization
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
          <Stack spacing={2}>
            {serverError && (
              <Alert severity="error" role="alert">
                {serverError}
              </Alert>
            )}
            <TextField
              inputRef={nameRef}
              autoFocus
              id="create-org-name"
              name="name"
              label="Organization name"
              required
              fullWidth
              autoComplete="organization"
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                if (touched.name && errors.name) {
                  setErrors((prev) => ({ ...prev, name: validateOrganizationName(val) }));
                }
              }}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, name: true }));
                setErrors((prev) => ({ ...prev, name: validateOrganizationName(name) }));
              }}
              error={Boolean(touched.name && errors.name)}
              helperText={touched.name && errors.name ? errors.name : undefined}
            />

            <TextField
              inputRef={slugRef}
              id="create-org-slug"
              name="slug"
              label="Workspace slug (optional)"
              fullWidth
              placeholder="e.g. northstar-ops"
              value={slug}
              onChange={(e) => {
                const val = e.target.value;
                setSlug(val);
                if (touched.slug && errors.slug) {
                  setErrors((prev) => ({ ...prev, slug: validateSlug(val, false) }));
                }
              }}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, slug: true }));
                setErrors((prev) => ({ ...prev, slug: validateSlug(slug, false) }));
              }}
              error={Boolean(touched.slug && errors.slug)}
              helperText={
                touched.slug && errors.slug
                  ? errors.slug
                  : 'Used as your unique tenant identifier.'
              }
              slotProps={{
                htmlInput: {
                  spellCheck: false,
                  autoCapitalize: 'none',
                },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button type="button" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create organization'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
