import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Group,
  Modal,
  PasswordInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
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
    if (user?.role !== 'admin') return;
    load();
  }, [user?.role]);

  if (user?.role !== 'admin') return <Navigate to="/tickets" replace />;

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
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Title order={4}>Users</Title>
        <Button onClick={() => setCreateOpen(true)}>Create User</Button>
      </Group>

      <Card>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          {users.map((u) => (
            <Card key={u.id} withBorder>
              <Text fw={600}>{u.name}</Text>
              <Text size="sm" c="dimmed">
                {u.email} • {u.role} • {u.is_active ? 'active' : 'inactive'}
              </Text>
              {u.is_active && (
                <Button color="red" variant="subtle" size="xs" mt="xs" onClick={() => deactivate(u.id)}>
                  Deactivate
                </Button>
              )}
            </Card>
          ))}
        </SimpleGrid>
      </Card>

      <Modal opened={createOpen} onClose={() => setCreateOpen(false)} title="Create User" size="sm">
        <Stack gap="sm">
          <TextInput
            label="Email"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          />
          <TextInput
            label="Name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Select
            label="Role"
            value={form.role}
            onChange={(v) => setForm((f) => ({ ...f, role: v ?? 'requester' }))}
            data={['requester', 'dev', 'admin']}
          />
          <PasswordInput
            label="Password"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="subtle" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createUser}>Create</Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
