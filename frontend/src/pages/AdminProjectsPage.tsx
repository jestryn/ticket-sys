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
  Stack,
  Switch,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';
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
    if (user?.role !== 'admin') {
      return;
    }
    load();
  }, [user?.role]);

  if (user?.role !== 'admin') {
    return <Navigate to="/tickets" replace />;
  }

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
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', sm: 'center' }}
        spacing={{ xs: 1.25, sm: 0 }}
      >
        <Typography variant="h5">Projects</Typography>
        <Button variant="contained" onClick={() => setCreateOpen(true)} sx={{ alignSelf: { xs: 'stretch', sm: 'auto' } }}>
          Create Project
        </Button>
      </Stack>
      <Card>
        <CardContent>
          <Grid container spacing={2}>
            {projects.map((project) => (
              <Grid item xs={12} md={6} key={project.id}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="subtitle1">{project.name}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                      {project.description || 'No description'}
                    </Typography>
                    <FormControlLabel
                      control={<Switch checked={project.is_active} onChange={() => toggleActive(project)} />}
                      label={project.is_active ? 'Active' : 'Inactive'}
                    />
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create Project</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            <TextField
              label="Description"
              multiline
              minRows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button onClick={createProject} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
