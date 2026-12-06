import { useEffect, useState } from 'react';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2,
  Stack,
  Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { CreateOrgDialog } from '../components/CreateOrgDialog';
import { useAuth } from '../context/AuthContext';
import { OrganizationDetailsResponse } from '../types';

export function DashboardPage() {
  const { user, organization, organizations } = useAuth();
  const navigate = useNavigate();
  const [details, setDetails] = useState<OrganizationDetailsResponse | null>(null);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiClient.get<OrganizationDetailsResponse>('/organizations/current');
        if (active) setDetails(res.data);
      } catch {
        // Ignore non-critical error
      }
    }
    if (organization?.id) {
      load();
    }
    return () => {
      active = false;
    };
  }, [organization?.id]);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" component="h1" gutterBottom>
          Welcome back, {user?.fullName}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Active tenant workspace: <strong>{organization?.name}</strong> ({organization?.slug})
        </Typography>
      </Box>

      <Grid2 container spacing={2.5}>
        <Grid2 size={{ xs: 12, sm: 6, md: 4 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  Organization Users
                </Typography>
                <GroupOutlinedIcon color="primary" />
              </Stack>
              <Typography variant="h4" fontWeight={700} gutterBottom>
                {details?.stats.totalMembers ?? '—'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {details?.stats.activeMembers ?? 0} active in {organization?.name}
              </Typography>
              <Button type="button" variant="outlined" size="small" onClick={() => navigate('/users')}>
                Manage users
              </Button>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, sm: 6, md: 4 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  Organizations
                </Typography>
                <BusinessOutlinedIcon color="secondary" />
              </Stack>
              <Typography variant="h4" fontWeight={700} gutterBottom>
                {organizations.length}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Current role: <strong style={{ textTransform: 'capitalize' }}>{user?.role}</strong>
              </Typography>
              <Stack direction="row" spacing={1}>
                <Button type="button" variant="outlined" size="small" onClick={() => navigate('/organization')}>
                  Settings
                </Button>
                <Button
                  type="button"
                  variant="text"
                  size="small"
                  startIcon={<AddCircleOutlineIcon />}
                  onClick={() => setCreateOrgOpen(true)}
                >
                  New
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, md: 4 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  Workspace Security
                </Typography>
                <ConfirmationNumberOutlinedIcon color="action" />
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <Chip
                  label={organization?.status === 'active' ? 'Tenant Active' : 'Suspended'}
                  color={organization?.status === 'active' ? 'success' : 'warning'}
                  size="small"
                />
                <Chip
                  label={`Plan: ${organization?.plan ?? 'free'}`}
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: 'capitalize' }}
                />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                All team members, sessions, and permissions are scoped exclusively to{' '}
                <strong>{organization?.name}</strong>.
              </Typography>
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>

      <CreateOrgDialog open={createOrgOpen} onClose={() => setCreateOrgOpen(false)} />
    </Stack>
  );
}
