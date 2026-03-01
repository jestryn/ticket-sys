import { useEffect, useMemo, useState } from 'react';
import {
  Autocomplete,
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
import { DataGrid, type GridColDef, type GridPaginationModel, type GridSortModel } from '@mui/x-data-grid';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { fetchJson } from '../api/client';
import type { Ticket } from '../types/api';
import { useAuth } from '../contexts/AuthContext';
import { StatusChip } from '../components/StatusChip';
import { useToast } from '../contexts/ToastContext';

const createTicketSchema = z.object({
  project_id: z.string().uuid(),
  type: z.enum(['Bug', 'Feature Request', 'General Request', 'Access Request', 'Incident', 'Other']),
  priority: z.enum(['P1', 'P2', 'P3', 'P4']),
  title: z.string().min(3),
  description: z.string().min(3),
  business_impact_level: z.enum(['Low', 'Medium', 'High']),
  business_impact_detail: z.string().min(3),
  steps_to_reproduce: z.string().optional(),
  expected_behavior: z.string().optional(),
  actual_behavior: z.string().optional(),
  environment: z.string().optional(),
});

type CreateTicketValues = z.infer<typeof createTicketSchema>;

type ProjectOption = {
  id: string;
  name: string;
  is_active: boolean;
};

export function TicketsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [rows, setRows] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [sortModel, setSortModel] = useState<GridSortModel>([{ field: 'updated_at', sort: 'desc' }]);
  const [filters, setFilters] = useState({
    status: '',
    project_id: '',
    type: '',
    priority: '',
    search: '',
    assignment: 'all',
  });
  const [createOpen, setCreateOpen] = useState(false);

  const createForm = useForm<CreateTicketValues>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      project_id: '',
      type: 'General Request',
      priority: 'P3',
      title: '',
      description: '',
      business_impact_level: 'Medium',
      business_impact_detail: '',
      steps_to_reproduce: '',
      expected_behavior: '',
      actual_behavior: '',
      environment: '',
    },
  });

  const columns = useMemo<GridColDef<Ticket>[]>(
    () => [
      { field: 'id', headerName: 'Ticket ID', flex: 1, minWidth: 220 },
      { field: 'project_name', headerName: 'Project', flex: 1, minWidth: 170 },
      { field: 'title', headerName: 'Title', flex: 1.5, minWidth: 220 },
      { field: 'priority', headerName: 'Priority', width: 90 },
      {
        field: 'status',
        headerName: 'Status',
        width: 190,
        renderCell: (params) => <StatusChip status={params.value} />,
      },
      { field: 'updated_at', headerName: 'Updated', flex: 1, minWidth: 160 },
    ],
    [],
  );

  const fetchProjects = async () => {
    try {
      const res = await fetchJson<{ projects: ProjectOption[] }>('/api/projects');
      setProjects(res.projects.filter((p) => p.is_active));
    } catch {
      toast.error('Failed to load projects');
    }
  };

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const sort = sortModel[0] ?? { field: 'updated_at', sort: 'desc' };
      const query = new URLSearchParams({
        page: String(page + 1),
        pageSize: String(pageSize),
        sortField: sort.field,
        sortDirection: sort.sort ?? 'desc',
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) {
          query.set(key, value);
        }
      });

      const res = await fetchJson<{ rows: Ticket[]; total: number }>(`/api/tickets?${query.toString()}`);
      setRows(res.rows);
      setTotal(res.total);
    } catch {
      toast.error('Failed to load tickets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [page, pageSize, sortModel, filters]);

  useEffect(() => {
    fetchProjects();
  }, []);

  const createTicket = createForm.handleSubmit(async (values) => {
    try {
      await fetchJson('/api/tickets', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      toast.success('Ticket created');
      setCreateOpen(false);
      createForm.reset();
      fetchTickets();
    } catch {
      toast.error('Failed to create ticket');
    }
  });

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h5">Tickets</Typography>
        <Button variant="contained" onClick={() => setCreateOpen(true)}>
          New Ticket
        </Button>
      </Stack>

      <Card>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                select
                fullWidth
                size="small"
                label="Status"
                value={filters.status}
                onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              >
                <MenuItem value="">All</MenuItem>
                {['Submitted', 'Triaged', 'In Progress', 'Waiting on Requester', 'Blocked', 'Done', 'Canceled'].map((s) => (
                  <MenuItem key={s} value={s}>
                    {s}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                select
                fullWidth
                size="small"
                label="Priority"
                value={filters.priority}
                onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
              >
                <MenuItem value="">All</MenuItem>
                {['P1', 'P2', 'P3', 'P4'].map((p) => (
                  <MenuItem key={p} value={p}>
                    {p}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                select
                fullWidth
                size="small"
                label="Type"
                value={filters.type}
                onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
              >
                <MenuItem value="">All</MenuItem>
                {['Bug', 'Feature Request', 'General Request', 'Access Request', 'Incident', 'Other'].map((t) => (
                  <MenuItem key={t} value={t}>
                    {t}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <Autocomplete
                options={projects}
                size="small"
                getOptionLabel={(o) => o.name}
                value={projects.find((p) => p.id === filters.project_id) ?? null}
                onChange={(_, project) => setFilters((f) => ({ ...f, project_id: project?.id ?? '' }))}
                renderInput={(params) => <TextField {...params} label="Project" />}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                fullWidth
                size="small"
                label="Search"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              />
            </Grid>
            {(user?.role === 'dev' || user?.role === 'admin') && (
              <Grid item xs={12} sm={6} md={2}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Assignment"
                  value={filters.assignment}
                  onChange={(e) => setFilters((f) => ({ ...f, assignment: e.target.value }))}
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="unassigned">Unassigned</MenuItem>
                  <MenuItem value="assignedToMe">Assigned to Me</MenuItem>
                </TextField>
              </Grid>
            )}
          </Grid>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            columns={columns}
            rows={rows}
            loading={loading}
            pageSizeOptions={[10, 20, 50]}
            paginationMode="server"
            sortingMode="server"
            rowCount={total}
            paginationModel={{ page, pageSize }}
            onPaginationModelChange={(model: GridPaginationModel) => {
              setPage(model.page);
              setPageSize(model.pageSize);
            }}
            sortModel={sortModel}
            onSortModelChange={setSortModel}
            onRowClick={(params) => navigate(`/tickets/${params.id}`)}
          />
        </CardContent>
      </Card>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Create Ticket</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ pt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                fullWidth
                label="Project"
                {...createForm.register('project_id')}
                error={Boolean(createForm.formState.errors.project_id)}
                helperText={createForm.formState.errors.project_id?.message}
              >
                {projects.map((p) => (
                  <MenuItem key={p.id} value={p.id}>
                    {p.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                select
                fullWidth
                label="Type"
                {...createForm.register('type')}
              >
                {['Bug', 'Feature Request', 'General Request', 'Access Request', 'Incident', 'Other'].map((v) => (
                  <MenuItem key={v} value={v}>
                    {v}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={3}>
              <TextField
                select
                fullWidth
                label="Priority"
                {...createForm.register('priority')}
              >
                {['P1', 'P2', 'P3', 'P4'].map((v) => (
                  <MenuItem key={v} value={v}>
                    {v}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Title"
                {...createForm.register('title')}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                multiline
                minRows={3}
                {...createForm.register('description')}
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                select
                fullWidth
                label="Business Impact"
                {...createForm.register('business_impact_level')}
              >
                {['Low', 'Medium', 'High'].map((v) => (
                  <MenuItem key={v} value={v}>
                    {v}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={8}>
              <TextField
                fullWidth
                label="Business Impact Detail"
                {...createForm.register('business_impact_detail')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Expected Behavior"
                {...createForm.register('expected_behavior')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Actual Behavior"
                {...createForm.register('actual_behavior')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Environment"
                {...createForm.register('environment')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Steps to Reproduce"
                {...createForm.register('steps_to_reproduce')}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button onClick={() => createTicket()} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
