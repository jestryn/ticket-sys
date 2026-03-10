import { useEffect, useMemo, useState } from 'react';
import {
  Autocomplete as MantineAutocomplete,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import {
  MantineReactTable,
  useMantineReactTable,
  type MRT_ColumnDef,
  type MRT_PaginationState,
  type MRT_SortingState,
} from 'mantine-react-table';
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

type ProjectOption = { id: string; name: string; is_active: boolean };

const TICKET_TYPES = ['Bug', 'Feature Request', 'General Request', 'Access Request', 'Incident', 'Other'];
const PRIORITIES = ['P1', 'P2', 'P3', 'P4'];
const STATUSES = ['Submitted', 'Triaged', 'In Progress', 'Waiting on Requester', 'Blocked', 'Done', 'Canceled'];

export function TicketsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const isListMode = useMediaQuery('(max-width: 960px)');

  const [rows, setRows] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [pagination, setPagination] = useState<MRT_PaginationState>({ pageIndex: 0, pageSize: 10 });
  const [sorting, setSorting] = useState<MRT_SortingState>([{ id: 'updated_at', desc: true }]);
  const [filters, setFilters] = useState({
    status: '', project_id: '', type: '', priority: '', search: '', assignment: 'all',
  });
  const [createOpen, setCreateOpen] = useState(false);

  // Mobile-mode pagination (separate from table)
  const [mobilePage, setMobilePage] = useState(0);

  const createForm = useForm<CreateTicketValues>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      project_id: '', type: 'General Request', priority: 'P3', title: '', description: '',
      business_impact_level: 'Medium', business_impact_detail: '',
      steps_to_reproduce: '', expected_behavior: '', actual_behavior: '', environment: '',
    },
  });

  const columns = useMemo<MRT_ColumnDef<Ticket>[]>(() => [
    { accessorKey: 'id', header: 'Ticket ID', minSize: 220 },
    { accessorKey: 'project_name', header: 'Project', minSize: 170 },
    { accessorKey: 'title', header: 'Title', minSize: 220, grow: true },
    { accessorKey: 'priority', header: 'Priority', size: 90 },
    {
      accessorKey: 'status',
      header: 'Status',
      size: 190,
      Cell: ({ cell }) => <StatusChip status={cell.getValue<string>()} />,
    },
    { accessorKey: 'updated_at', header: 'Updated', minSize: 160 },
  ], []);

  const fetchProjects = async () => {
    try {
      const res = await fetchJson<{ projects: ProjectOption[] }>('/api/projects');
      setProjects(res.projects.filter((p) => p.is_active));
    } catch {
      toast.error('Failed to load projects');
    }
  };

  const fetchTickets = async (page: number) => {
    setLoading(true);
    try {
      const sort = sorting[0] ?? { id: 'updated_at', desc: true };
      const query = new URLSearchParams({
        page: String(page + 1),
        pageSize: String(pagination.pageSize),
        sortField: sort.id,
        sortDirection: sort.desc ? 'desc' : 'asc',
      });
      Object.entries(filters).forEach(([key, value]) => {
        if (value && value !== 'all') query.set(key, value);
        else if (key === 'assignment' && value === 'all') { /* omit */ }
        else if (value) query.set(key, value);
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
    fetchTickets(isListMode ? mobilePage : pagination.pageIndex);
  }, [pagination.pageIndex, pagination.pageSize, sorting, filters, mobilePage]);

  useEffect(() => {
    fetchProjects();
  }, []);

  const createTicket = createForm.handleSubmit(async (values) => {
    try {
      await fetchJson('/api/tickets', { method: 'POST', body: JSON.stringify(values) });
      toast.success('Ticket created');
      setCreateOpen(false);
      createForm.reset();
      fetchTickets(isListMode ? mobilePage : pagination.pageIndex);
    } catch {
      toast.error('Failed to create ticket');
    }
  });

  const table = useMantineReactTable({
    columns,
    data: rows,
    rowCount: total,
    state: { isLoading: loading, pagination, sorting },
    manualPagination: true,
    manualSorting: true,
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    enableColumnActions: false,
    enableFilters: false,
    enableGlobalFilter: false,
    mantineTableBodyRowProps: ({ row }) => ({
      onClick: () => navigate(`/tickets/${row.original.id}`),
      style: { cursor: 'pointer' },
    }),
  });

  const filterBar = (
    <Card>
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3, lg: 6 }} spacing="sm">
        <Select
          placeholder="All statuses"
          label="Status"
          clearable
          data={STATUSES}
          value={filters.status || null}
          onChange={(v) => setFilters((f) => ({ ...f, status: v ?? '' }))}
        />
        <Select
          placeholder="All priorities"
          label="Priority"
          clearable
          data={PRIORITIES}
          value={filters.priority || null}
          onChange={(v) => setFilters((f) => ({ ...f, priority: v ?? '' }))}
        />
        <Select
          placeholder="All types"
          label="Type"
          clearable
          data={TICKET_TYPES}
          value={filters.type || null}
          onChange={(v) => setFilters((f) => ({ ...f, type: v ?? '' }))}
        />
        <Select
          placeholder="All projects"
          label="Project"
          clearable
          data={projects.map((p) => ({ value: p.id, label: p.name }))}
          value={filters.project_id || null}
          onChange={(v) => setFilters((f) => ({ ...f, project_id: v ?? '' }))}
        />
        <TextInput
          label="Search"
          placeholder="Search…"
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
        />
        {(user?.role === 'dev' || user?.role === 'admin') && (
          <Select
            label="Assignment"
            data={[
              { value: 'all', label: 'All' },
              { value: 'unassigned', label: 'Unassigned' },
              { value: 'assignedToMe', label: 'Assigned to Me' },
            ]}
            value={filters.assignment}
            onChange={(v) => setFilters((f) => ({ ...f, assignment: v ?? 'all' }))}
          />
        )}
      </SimpleGrid>
    </Card>
  );

  return (
    <Stack gap="md" style={{ minWidth: 0, width: '100%' }}>
      <Group justify="space-between" align="center">
        <Title order={4}>Tickets</Title>
        <Button onClick={() => setCreateOpen(true)}>New Ticket</Button>
      </Group>

      {filterBar}

      <Card p={isListMode ? 'sm' : 0} style={{ overflow: 'hidden' }}>
        {isListMode ? (
          <Stack gap="sm">
            {loading && <Text c="dimmed">Loading tickets...</Text>}
            {!loading && rows.length === 0 && <Text c="dimmed">No tickets found.</Text>}
            {!loading && rows.map((ticket) => (
              <Card
                key={ticket.id}
                withBorder
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/tickets/${ticket.id}`)}
                p="sm"
              >
                <Stack gap="xs">
                  <Text fw={600} size="sm" style={{ lineHeight: 1.3 }}>{ticket.title}</Text>
                  <Text size="xs" c="dimmed">{ticket.project_name} • {ticket.id}</Text>
                  <Group gap="xs" wrap="wrap">
                    <StatusChip status={ticket.status} />
                    <Badge size="sm" color="blue" variant="light">{ticket.priority}</Badge>
                    <Badge size="sm" variant="light">{ticket.type}</Badge>
                  </Group>
                  <Text size="xs" c="dimmed">Updated {new Date(ticket.updated_at).toLocaleString()}</Text>
                </Stack>
              </Card>
            ))}
            <Group justify="space-between" align="center" pt="xs">
              <Button
                variant="outline"
                size="xs"
                onClick={() => setMobilePage((p) => Math.max(0, p - 1))}
                disabled={mobilePage === 0 || loading}
              >
                Previous
              </Button>
              <Text size="xs" c="dimmed">Page {mobilePage + 1}</Text>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setMobilePage((p) => p + 1)}
                disabled={loading || (mobilePage + 1) * pagination.pageSize >= total}
              >
                Next
              </Button>
            </Group>
          </Stack>
        ) : (
          <MantineReactTable table={table} />
        )}
      </Card>

      {/* Create Ticket Modal */}
      <Modal
        opened={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Ticket"
        size="lg"
        fullScreen={useMediaQuery('(max-width: 600px)') ?? false}
      >
        <form onSubmit={createTicket}>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
            <Select
              label="Project"
              data={projects.map((p) => ({ value: p.id, label: p.name }))}
              error={createForm.formState.errors.project_id?.message}
              {...createForm.register('project_id')}
              onChange={(v) => createForm.setValue('project_id', v ?? '')}
              value={createForm.watch('project_id')}
            />
            <Select
              label="Type"
              data={TICKET_TYPES}
              {...createForm.register('type')}
              onChange={(v) => createForm.setValue('type', (v ?? 'General Request') as CreateTicketValues['type'])}
              value={createForm.watch('type')}
            />
            <Select
              label="Priority"
              data={PRIORITIES}
              {...createForm.register('priority')}
              onChange={(v) => createForm.setValue('priority', (v ?? 'P3') as CreateTicketValues['priority'])}
              value={createForm.watch('priority')}
            />
            <Select
              label="Business Impact"
              data={['Low', 'Medium', 'High']}
              {...createForm.register('business_impact_level')}
              onChange={(v) => createForm.setValue('business_impact_level', (v ?? 'Medium') as CreateTicketValues['business_impact_level'])}
              value={createForm.watch('business_impact_level')}
            />
          </SimpleGrid>
          <Stack gap="sm" mt="sm">
            <TextInput
              label="Title"
              error={createForm.formState.errors.title?.message}
              {...createForm.register('title')}
            />
            <Textarea
              label="Description"
              minRows={3}
              error={createForm.formState.errors.description?.message}
              {...createForm.register('description')}
            />
            <TextInput
              label="Business Impact Detail"
              error={createForm.formState.errors.business_impact_detail?.message}
              {...createForm.register('business_impact_detail')}
            />
          </Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm" mt="sm">
            <TextInput label="Expected Behavior" {...createForm.register('expected_behavior')} />
            <TextInput label="Actual Behavior" {...createForm.register('actual_behavior')} />
            <TextInput label="Environment" {...createForm.register('environment')} />
            <TextInput label="Steps to Reproduce" {...createForm.register('steps_to_reproduce')} />
          </SimpleGrid>
          <Group justify="flex-end" mt="md">
            <Button variant="subtle" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createForm.formState.isSubmitting}>Create</Button>
          </Group>
        </form>
      </Modal>
    </Stack>
  );
}
