import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Navigate } from 'react-router-dom';
import { fetchJson, fetchJsonNoContent } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import type { User } from '../types/api';

export function AdminUsersPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', role: 'requester', password: '' });

  const load = async () => {
    try {
      const res = await fetchJson<{ users: User[] }>('/api/admin/users');
      setUsers(res.users);
    } catch {
      toast.error('Failed to load users');
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') {
      return;
    }
    load();
  }, [user?.role]);

  if (user?.role !== 'admin') {
    return <Navigate to="/tickets" replace />;
  }

  const createUser = async () => {
    try {
      await fetchJsonNoContent('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      toast.success('User created');
      setCreateOpen(false);
      setForm({ email: '', name: '', role: 'requester', password: '' });
      load();
    } catch {
      toast.error('Failed to create user');
    }
  };

  const deactivate = async (id: string) => {
    try {
      await fetchJsonNoContent(`/api/admin/users/${id}/deactivate`, { method: 'POST' });
      toast.success('User deactivated');
      load();
    } catch {
      toast.error('Failed to deactivate user');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', sm: 'center' }}
        spacing={{ xs: 1.25, sm: 0 }}
      >
        <Typography variant="h5">Users</Typography>
        <Button variant="contained" onClick={() => setCreateOpen(true)} sx={{ alignSelf: { xs: 'stretch', sm: 'auto' } }}>
          Create User
        </Button>
      </Stack>
      <Card>
        <CardContent>
          <Grid container spacing={2}>
            {users.map((u) => (
              <Grid item xs={12} md={6} key={u.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle1">{u.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {u.email} • {u.role} • {u.is_active ? 'active' : 'inactive'}
                    </Typography>
                    {u.is_active && (
                      <Button color="error" onClick={() => deactivate(u.id)} sx={{ mt: 1 }}>
                        Deactivate
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create User</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            <TextField label="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            <TextField select label="Role" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
              {['requester', 'dev', 'admin'].map((r) => (
                <MenuItem key={r} value={r}>
                  {r}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Password"
              type="password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button onClick={createUser} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
