import { useState } from 'react';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Chip,
  Divider,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Select,
  SelectChangeEvent,
  Snackbar,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { extractApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CreateOrgDialog } from './CreateOrgDialog';

const DRAWER_WIDTH = 264;

const NAV_ITEMS = [
  { label: 'Overview', path: '/', icon: <DashboardOutlinedIcon /> },
  { label: 'Users & Roles', path: '/users', icon: <GroupOutlinedIcon /> },
  { label: 'Organization', path: '/organization', icon: <BusinessOutlinedIcon /> },
];

export function AppLayout() {
  const { user, organization, organizations, switchOrganization, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  const handleOrgChange = async (event: SelectChangeEvent<string>) => {
    const val = event.target.value;
    if (val === '__create_new__') {
      setCreateOrgOpen(true);
      return;
    }
    if (val === organization?.id) return;

    try {
      await switchOrganization(val);
      const target = organizations.find((o) => o.id === val);
      setToast({
        message: `Switched workspace to ${target?.name ?? 'organization'}.`,
        severity: 'success',
      });
    } catch (err) {
      setToast({
        message: extractApiErrorMessage(err, 'Failed to switch organization.'),
        severity: 'error',
      });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ px: 2.5, gap: 1.25 }}>
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: 1.5,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ConfirmationNumberOutlinedIcon fontSize="small" />
        </Box>
        <Box>
          <Typography variant="subtitle1" fontWeight={700} lineHeight={1.2}>
            DeskPulse
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Multi-Tenant Support
          </Typography>
        </Box>
      </Toolbar>

      <Divider />

      <Box sx={{ p: 2 }}>
        <FormControl fullWidth size="small">
          <InputLabel id="workspace-select-label">Active Organization</InputLabel>
          <Select
            labelId="workspace-select-label"
            id="workspace-select"
            label="Active Organization"
            value={organization?.id ?? ''}
            onChange={handleOrgChange}
          >
            {organizations.map((org) => (
              <MenuItem key={org.id} value={org.id}>
                <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" width="100%">
                  <Typography variant="body2" noWrap sx={{ maxWidth: 135 }}>
                    {org.name}
                  </Typography>
                  <Chip label={org.role} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.68rem' }} />
                </Stack>
              </MenuItem>
            ))}
            <Divider />
            <MenuItem value="__create_new__">
              <Stack direction="row" spacing={1} alignItems="center" color="primary.main">
                <AddCircleOutlineIcon fontSize="small" />
                <Typography variant="body2" fontWeight={600}>
                  Create organization
                </Typography>
              </Stack>
            </MenuItem>
          </Select>
        </FormControl>
      </Box>

      <Box component="nav" aria-label="Primary" sx={{ flexGrow: 1, px: 1.5 }}>
        <List disablePadding>
          {NAV_ITEMS.map((item) => {
            const selected = location.pathname === item.path;
            return (
              <ListItemButton
                key={item.path}
                selected={selected}
                onClick={() => {
                  navigate(item.path);
                  setMobileOpen(false);
                }}
                sx={{
                  borderRadius: 1.5,
                  mb: 0.5,
                  '&.Mui-selected': {
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    '& .MuiListItemIcon-root': {
                      color: 'primary.contrastText',
                    },
                    '&:hover': {
                      bgcolor: 'primary.dark',
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 38 }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} primaryTypographyProps={{ fontWeight: selected ? 600 : 500 }} />
              </ListItemButton>
            );
          })}
        </List>
      </Box>

      <Divider />

      <Box sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: 'secondary.main', fontSize: '0.9rem' }}>
            {user?.fullName?.slice(0, 2).toUpperCase() ?? 'U'}
          </Avatar>
          <Box sx={{ minWidth: 0, flexGrow: 1 }}>
            <Typography variant="body2" fontWeight={600} noWrap>
              {user?.fullName}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {user?.email}
            </Typography>
          </Box>
        </Stack>
        <ListItemButton
          onClick={handleLogout}
          sx={{ borderRadius: 1.5, py: 0.75, color: 'text.secondary' }}
        >
          <ListItemIcon sx={{ minWidth: 34, color: 'inherit' }}>
            <LogoutOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary="Sign out" primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }} />
        </ListItemButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconButton
              type="button"
              color="inherit"
              aria-label="Open navigation menu"
              edge="start"
              onClick={() => setMobileOpen((prev) => !prev)}
              sx={{ display: { md: 'none' } }}
            >
              <MenuIcon />
            </IconButton>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="subtitle1" fontWeight={600}>
                {organization?.name}
              </Typography>
              <Chip
                label={organization?.slug}
                size="small"
                variant="outlined"
                sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
              />
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            <Chip
              label={`Role: ${user?.role ?? 'member'}`}
              size="small"
              color={user?.role === 'owner' || user?.role === 'admin' ? 'primary' : 'default'}
              variant="outlined"
            />
          </Stack>
        </Toolbar>
      </AppBar>

      <Box component="aside" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: DRAWER_WIDTH,
              borderRight: '1px solid',
              borderColor: 'divider',
            },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, sm: 3, md: 4 },
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
        }}
      >
        <Toolbar />
        <Outlet />
      </Box>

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
    </Box>
  );
}
