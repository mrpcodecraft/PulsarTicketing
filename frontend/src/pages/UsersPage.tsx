import React, { useCallback, useEffect, useId, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { apiClient, extractApiErrorMessage } from '../api/client';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import { UserFormDialog } from '../components/UserFormDialog';
import { useAuth } from '../context/AuthContext';
import { MemberStatus, OrganizationRole, PaginatedUsersResponse, UserSummary } from '../types';

function roleChipColor(role: OrganizationRole): 'primary' | 'secondary' | 'info' | 'default' {
  switch (role) {
    case 'owner':
      return 'primary';
    case 'admin':
      return 'secondary';
    case 'agent':
      return 'info';
    default:
      return 'default';
  }
}

function statusChipColor(status: MemberStatus): 'success' | 'warning' | 'error' {
  switch (status) {
    case 'active':
      return 'success';
    case 'invited':
      return 'warning';
    case 'suspended':
      return 'error';
  }
}

export function UsersPage() {
  const { user: currentUser, organization } = useAuth();
  const tableHeadingId = useId();
  const canManageUsers = currentUser?.role === 'owner' || currentUser?.role === 'admin';

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);

  const [deletingUser, setDeletingUser] = useState<UserSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!organization?.id) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiClient.get<PaginatedUsersResponse>('/users', {
        params: {
          search: appliedSearch || undefined,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
          page: page + 1,
          limit: rowsPerPage,
        },
      });
      setUsers(res.data.items);
      setTotal(res.data.pagination.total);
    } catch (err) {
      setLoadError(extractApiErrorMessage(err, 'Failed to load organization users.'));
    } finally {
      setLoading(false);
    }
  }, [organization?.id, appliedSearch, roleFilter, statusFilter, page, rowsPerPage]);

  useEffect(() => {
    setPage(0);
  }, [organization?.id]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(0);
    setAppliedSearch(searchInput.trim());
  };

  const handleOpenCreate = () => {
    setEditingUser(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (target: UserSummary) => {
    setEditingUser(target);
    setFormOpen(true);
  };

  const handleUserSaved = (savedUser: UserSummary, mode: 'create' | 'edit') => {
    setToast({
      message:
        mode === 'create'
          ? `Added ${savedUser.fullName} to ${organization?.name}.`
          : `Updated ${savedUser.fullName}.`,
      severity: 'success',
    });
    fetchUsers();
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await apiClient.delete(`/users/${deletingUser.id}`);
      const removedName = deletingUser.fullName;
      setDeletingUser(null);
      setToast({
        message: `Removed ${removedName} from ${organization?.name}.`,
        severity: 'success',
      });
      fetchUsers();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err, 'Failed to remove user.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const canModifyTarget = (target: UserSummary) => {
    if (!canManageUsers) return false;
    if (target.role === 'owner' && currentUser?.role !== 'owner') return false;
    return true;
  };

  const canDeleteTarget = (target: UserSummary) => {
    if (!canModifyTarget(target)) return false;
    if (target.id === currentUser?.id) return false;
    return true;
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
          <Typography variant="h4" component="h1" id={tableHeadingId}>
            Users &amp; Roles
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage members, roles, and access inside <strong>{organization?.name}</strong>.
          </Typography>
        </Box>

        {canManageUsers && (
          <Button type="button" variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate}>
            Add user
          </Button>
        )}
      </Stack>

      {!canManageUsers && (
        <Alert severity="info">
          You have <strong>{currentUser?.role}</strong> access. Only organization owners and admins can add, edit, or remove users.
        </Alert>
      )}

      <Card variant="outlined">
        <Box sx={{ p: 2.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Box component="search">
            <Stack
              component="form"
              onSubmit={handleSearchSubmit}
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'stretch', md: 'center' }}
            >
              <TextField
                id="users-search"
                name="search"
                label="Search users"
                placeholder="Search by name or email"
                size="small"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                sx={{ flexGrow: 1, minWidth: { md: 240 } }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" color="action" />
                      </InputAdornment>
                    ),
                  },
                }}
              />

              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel id="filter-role-label">Role</InputLabel>
                <Select
                  labelId="filter-role-label"
                  id="filter-role"
                  label="Role"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <MenuItem value="">All roles</MenuItem>
                  <MenuItem value="owner">Owner</MenuItem>
                  <MenuItem value="admin">Admin</MenuItem>
                  <MenuItem value="agent">Agent</MenuItem>
                  <MenuItem value="member">Member</MenuItem>
                </Select>
              </FormControl>

              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel id="filter-status-label">Status</InputLabel>
                <Select
                  labelId="filter-status-label"
                  id="filter-status"
                  label="Status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <MenuItem value="">All statuses</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="invited">Invited</MenuItem>
                  <MenuItem value="suspended">Suspended</MenuItem>
                </Select>
              </FormControl>

              <Stack direction="row" spacing={1}>
                <Button type="submit" variant="outlined">
                  Search
                </Button>
                <Tooltip title="Refresh users">
                  <IconButton type="button" aria-label="Refresh users list" onClick={fetchUsers}>
                    <RefreshIcon />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          </Box>
        </Box>

        {loadError && (
          <Alert severity="error" role="alert" sx={{ m: 2 }}>
            {loadError}
          </Alert>
        )}

        <Paper
          elevation={0}
          tabIndex={0}
          role="region"
          aria-labelledby={tableHeadingId}
          sx={{ overflowX: 'auto' }}
        >
          <Table aria-label="Organization users">
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col">
                  User
                </TableCell>
                <TableCell component="th" scope="col">
                  Role
                </TableCell>
                <TableCell component="th" scope="col">
                  Status
                </TableCell>
                <TableCell component="th" scope="col">
                  Last login
                </TableCell>
                <TableCell component="th" scope="col">
                  Joined
                </TableCell>
                {canManageUsers && (
                  <TableCell component="th" scope="col" align="right">
                    Actions
                  </TableCell>
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell colSpan={canManageUsers ? 6 : 5}>
                      <Skeleton height={34} />
                    </TableCell>
                  </TableRow>
                ))
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canManageUsers ? 6 : 5} align="center" sx={{ py: 6 }}>
                    <Typography variant="body1" fontWeight={600} gutterBottom>
                      No users match your filters
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Try clearing your search criteria or add a new team member.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>
                      <Stack spacing={0.25}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" fontWeight={600}>
                            {row.fullName}
                          </Typography>
                          {row.id === currentUser?.id && (
                            <Chip label="You" size="small" variant="outlined" sx={{ height: 20, fontSize: '0.68rem' }} />
                          )}
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {row.email}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={row.role}
                        size="small"
                        color={roleChipColor(row.role)}
                        sx={{ textTransform: 'capitalize', fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={row.status}
                        size="small"
                        color={statusChipColor(row.status)}
                        variant="outlined"
                        sx={{ textTransform: 'capitalize', fontWeight: 600 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {row.lastLoginAt ? new Date(row.lastLoginAt).toLocaleString() : 'Never'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {new Date(row.createdAt).toLocaleDateString()}
                      </Typography>
                    </TableCell>
                    {canManageUsers && (
                      <TableCell align="right">
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip
                            title={
                              canModifyTarget(row)
                                ? `Edit ${row.fullName}`
                                : 'Only an owner can modify an owner account'
                            }
                          >
                            <span>
                              <IconButton
                                type="button"
                                size="small"
                                aria-label={`Edit ${row.fullName}`}
                                disabled={!canModifyTarget(row)}
                                onClick={() => handleOpenEdit(row)}
                              >
                                <EditOutlinedIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip
                            title={
                              row.id === currentUser?.id
                                ? 'You cannot remove your own account'
                                : canDeleteTarget(row)
                                  ? `Remove ${row.fullName}`
                                  : 'Only an owner can remove an owner account'
                            }
                          >
                            <span>
                              <IconButton
                                type="button"
                                size="small"
                                color="error"
                                aria-label={`Remove ${row.fullName}`}
                                disabled={!canDeleteTarget(row)}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeletingUser(row);
                                }}
                              >
                                <DeleteOutlineIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Paper>

        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_e, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 10, 25]}
        />
      </Card>

      <UserFormDialog
        open={formOpen}
        actorRole={currentUser?.role ?? 'member'}
        editingUser={editingUser}
        onClose={() => setFormOpen(false)}
        onSaved={handleUserSaved}
      />

      <ConfirmDeleteDialog
        open={Boolean(deletingUser)}
        title="Remove user from organization?"
        description={
          deletingUser
            ? `${deletingUser.fullName} (${deletingUser.email}) will immediately lose access to ${organization?.name}.`
            : ''
        }
        error={deleteError}
        isDeleting={isDeleting}
        onCancel={() => {
          setDeletingUser(null);
          setDeleteError(null);
        }}
        onConfirm={handleConfirmDelete}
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
