import React, { useEffect, useState } from 'react';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid2,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { apiClient, extractApiErrorMessage } from '../api/client';
import { CreateOrgDialog } from '../components/CreateOrgDialog';
import { useAuth } from '../context/AuthContext';
import { OrganizationDetailsResponse, OrganizationSummary } from '../types';
import { validateOrganizationName, validateSlug } from '../utils/validation';

export function OrganizationPage() {
  const {
    user,
    organization,
    organizations,
    switchOrganization,
    updateCurrentOrganizationState,
  } = useAuth();

  const canEditOrg = user?.role === 'owner' || user?.role === 'admin';

  const [details, setDetails] = useState<OrganizationDetailsResponse | null>(null);
  const [name, setName] = useState(organization?.name ?? '');
  const [slug, setSlug] = useState(organization?.slug ?? '');
  const [touched, setTouched] = useState<{ name?: boolean; slug?: boolean }>({});
  const [errors, setErrors] = useState<{ name?: string | null; slug?: string | null }>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  useEffect(() => {
    setName(organization?.name ?? '');
    setSlug(organization?.slug ?? '');
    setTouched({});
    setErrors({});
    setSaveError(null);
  }, [organization?.id, organization?.name, organization?.slug]);

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      try {
        const res = await apiClient.get<OrganizationDetailsResponse>('/organizations/current');
        if (active) {
          setDetails(res.data);
        }
      } catch {
        // Non-critical stats failure
      }
    }
    if (organization?.id) {
      loadDetails();
    }
    return () => {
      active = false;
    };
  }, [organization?.id]);

  const handleSaveOrg = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaveError(null);

    const nameError = validateOrganizationName(name);
    const slugError = validateSlug(slug, true);
    setTouched({ name: true, slug: true });
    setErrors({ name: nameError, slug: slugError });

    if (nameError || slugError) return;

    setIsSaving(true);
    try {
      const res = await apiClient.patch<{ organization: OrganizationSummary }>('/organizations/current', {
        name: name.trim(),
        slug: slug.trim(),
      });
      updateCurrentOrganizationState(res.data.organization);
      setToast({
        message: 'Organization settings updated.',
        severity: 'success',
      });
    } catch (err) {
      setSaveError(extractApiErrorMessage(err, 'Failed to update organization settings.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSwitch = async (target: OrganizationSummary) => {
    if (target.id === organization?.id) return;
    try {
      await switchOrganization(target.id);
      setToast({
        message: `Switched workspace to ${target.name}.`,
        severity: 'success',
      });
    } catch (err) {
      setToast({
        message: extractApiErrorMessage(err, 'Failed to switch organization.'),
        severity: 'error',
      });
    }
  };

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
      >
        <Box>
          <Typography variant="h4" component="h1">
            Organization
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage tenant settings or create and switch between organizations.
          </Typography>
        </Box>

        <Button
          type="button"
          variant="contained"
          startIcon={<AddCircleOutlineIcon />}
          onClick={() => setCreateOrgOpen(true)}
        >
          New organization
        </Button>
      </Stack>

      <Grid2 container spacing={3}>
        <Grid2 size={{ xs: 12, lg: 7 }}>
          <Card variant="outlined">
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="h6" component="h2">
                  Current workspace settings
                </Typography>
                <Chip
                  label={`Plan: ${organization?.plan ?? 'free'}`}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ textTransform: 'capitalize' }}
                />
              </Stack>

              {saveError && (
                <Alert severity="error" role="alert" sx={{ mb: 2 }}>
                  {saveError}
                </Alert>
              )}

              {!canEditOrg && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  Only organization owners or admins can update workspace settings.
                </Alert>
              )}

              <Box component="form" noValidate onSubmit={handleSaveOrg}>
                <Stack spacing={2.25}>
                  <TextField
                    id="org-settings-name"
                    name="name"
                    label="Organization name"
                    required
                    fullWidth
                    disabled={!canEditOrg}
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
                    id="org-settings-slug"
                    name="slug"
                    label="Workspace slug"
                    required
                    fullWidth
                    disabled={!canEditOrg}
                    value={slug}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSlug(val);
                      if (touched.slug && errors.slug) {
                        setErrors((prev) => ({ ...prev, slug: validateSlug(val, true) }));
                      }
                    }}
                    onBlur={() => {
                      setTouched((prev) => ({ ...prev, slug: true }));
                      setErrors((prev) => ({ ...prev, slug: validateSlug(slug, true) }));
                    }}
                    error={Boolean(touched.slug && errors.slug)}
                    helperText={
                      touched.slug && errors.slug
                        ? errors.slug
                        : 'Unique URL-friendly identifier for this tenant.'
                    }
                    slotProps={{
                      htmlInput: {
                        spellCheck: false,
                        autoCapitalize: 'none',
                      },
                    }}
                  />

                  {canEditOrg && (
                    <Box>
                      <Button type="submit" variant="contained" disabled={isSaving}>
                        {isSaving ? 'Saving...' : 'Save organization'}
                      </Button>
                    </Box>
                  )}
                </Stack>
              </Box>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 5 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" component="h2" gutterBottom>
                Tenant membership summary
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                Live user counts isolated to <strong>{organization?.name}</strong>.
              </Typography>

              <Grid2 container spacing={2}>
                <Grid2 size={{ xs: 6 }}>
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'grey.50', border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.secondary">
                      Total users
                    </Typography>
                    <Typography variant="h5" fontWeight={700}>
                      {details?.stats.totalMembers ?? '—'}
                    </Typography>
                  </Box>
                </Grid2>
                <Grid2 size={{ xs: 6 }}>
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'grey.50', border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.secondary">
                      Active
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="success.main">
                      {details?.stats.activeMembers ?? '—'}
                    </Typography>
                  </Box>
                </Grid2>
                <Grid2 size={{ xs: 6 }}>
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'grey.50', border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.secondary">
                      Invited
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="warning.main">
                      {details?.stats.invitedMembers ?? '—'}
                    </Typography>
                  </Box>
                </Grid2>
                <Grid2 size={{ xs: 6 }}>
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'grey.50', border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.secondary">
                      Suspended
                    </Typography>
                    <Typography variant="h5" fontWeight={700} color="error.main">
                      {details?.stats.suspendedMembers ?? '—'}
                    </Typography>
                  </Box>
                </Grid2>
              </Grid2>
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>

      <Card variant="outlined">
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6" component="h2" gutterBottom>
            Your organizations ({organizations.length})
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Switch active tenant context at any time. All sessions and user queries are strictly isolated per organization.
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Stack spacing={1.5}>
            {organizations.map((org) => {
              const isCurrent = org.id === organization?.id;
              return (
                <Stack
                  key={org.id}
                  direction={{ xs: 'column', sm: 'row' }}
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  justifyContent="space-between"
                  spacing={1.5}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: isCurrent ? 'primary.main' : 'divider',
                    bgcolor: isCurrent ? 'primary.50' : 'background.paper',
                  }}
                >
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="subtitle1" fontWeight={600}>
                        {org.name}
                      </Typography>
                      <Chip label={org.role} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
                      {isCurrent && (
                        <Chip
                          icon={<CheckCircleIcon />}
                          label="Active"
                          size="small"
                          color="primary"
                        />
                      )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      Slug: {org.slug} · Created {new Date(org.createdAt).toLocaleDateString()}
                    </Typography>
                  </Box>

                  {!isCurrent && (
                    <Button
                      type="button"
                      variant="outlined"
                      size="small"
                      startIcon={<SwapHorizIcon />}
                      onClick={() => handleSwitch(org)}
                    >
                      Switch to workspace
                    </Button>
                  )}
                </Stack>
              );
            })}
          </Stack>
        </CardContent>
      </Card>

      <CreateOrgDialog
        open={createOrgOpen}
        onClose={() => setCreateOrgOpen(false)}
        onCreated={(orgName) =>
          setToast({
            message: `Created and switched to organization "${orgName}".`,
            severity: 'success',
          })
        }
      />

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={4500}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {toast ? (
          <Alert severity={toast.severity} onClose={() => setToast(null)} variant="filled">
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Stack>
  );
}
