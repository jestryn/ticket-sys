import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Group,
  Modal,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { Navigate } from 'react-router-dom';
import { fetchJson, fetchJsonNoContent } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';

type Project = {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
};

export function AdminProjectsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });

  const load = async () => {
    try {
      const res = await fetchJson<{ projects: Project[] }>('/api/admin/projects');
      setProjects(res.projects);
    } catch {
      toast.error('Failed to load projects');
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') return;
    load();
  }, [user?.role]);

  if (user?.role !== 'admin') return <Navigate to="/tickets" replace />;

  const createProject = async () => {
    try {
      await fetchJsonNoContent('/api/admin/projects', {
        method: 'POST',
        body: JSON.stringify({ name: form.name, description: form.description || null }),
      });
      toast.success('Project created');
      setCreateOpen(false);
      setForm({ name: '', description: '' });
      load();
    } catch {
      toast.error('Failed to create project');
    }
  };

  const toggleActive = async (project: Project) => {
    try {
      await fetchJsonNoContent('/api/admin/projects', {
        method: 'PUT',
        body: JSON.stringify({ id: project.id, is_active: !project.is_active }),
      });
      toast.success('Project updated');
      load();
    } catch {
      toast.error('Failed to update project');
    }
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Title order={4}>Projects</Title>
        <Button onClick={() => setCreateOpen(true)}>Create Project</Button>
      </Group>

      <Card>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          {projects.map((project) => (
            <Card key={project.id} withBorder>
              <Text fw={600}>{project.name}</Text>
              <Text size="sm" c="dimmed" mb="xs">
                {project.description || 'No description'}
              </Text>
              <Switch
                checked={project.is_active}
                onChange={() => toggleActive(project)}
                label={project.is_active ? 'Active' : 'Inactive'}
              />
            </Card>
          ))}
        </SimpleGrid>
      </Card>

      <Modal opened={createOpen} onClose={() => setCreateOpen(false)} title="Create Project" size="sm">
        <Stack gap="sm">
          <TextInput
            label="Name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Textarea
            label="Description"
            minRows={2}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="subtle" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createProject}>Create</Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
