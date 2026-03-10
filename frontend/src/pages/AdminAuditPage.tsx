import { useEffect, useState } from 'react';
import { Card, Stack, Title } from '@mantine/core';
import {
  MantineReactTable,
  useMantineReactTable,
  type MRT_ColumnDef,
  type MRT_PaginationState,
  type MRT_SortingState,
} from 'mantine-react-table';
import { Navigate } from 'react-router-dom';
import { fetchJson } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';

type AuditRow = {
  id: string;
  created_at: string;
  actor_email: string;
  actor_type: string;
  event_type: string;
  entity_type: string;
  entity_id: string;
};

const columns: MRT_ColumnDef<AuditRow>[] = [
  { accessorKey: 'created_at', header: 'Created', minSize: 180 },
  { accessorKey: 'actor_email', header: 'Actor', minSize: 180 },
  { accessorKey: 'actor_type', header: 'Actor Type', size: 130 },
  { accessorKey: 'event_type', header: 'Event', minSize: 200 },
  { accessorKey: 'entity_type', header: 'Entity Type', size: 140 },
  { accessorKey: 'entity_id', header: 'Entity ID', minSize: 220 },
];

export function AdminAuditPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState<MRT_PaginationState>({ pageIndex: 0, pageSize: 25 });
  const [sorting, setSorting] = useState<MRT_SortingState>([{ id: 'created_at', desc: true }]);

  const load = async () => {
    setLoading(true);
    try {
      const sort = sorting[0] ?? { id: 'created_at', desc: true };
      const query = new URLSearchParams({
        page: String(pagination.pageIndex + 1),
        pageSize: String(pagination.pageSize),
        sortField: sort.id,
        sortDirection: sort.desc ? 'desc' : 'asc',
      });
      const result = await fetchJson<{ rows: AuditRow[]; total: number }>(
        `/api/admin/audit?${query.toString()}`,
      );
      setRows(result.rows);
      setRowCount(result.total);
    } catch {
      toast.error('Failed to load audit log');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') return;
    load();
  }, [pagination.pageIndex, pagination.pageSize, sorting, user?.role]);

  if (user?.role !== 'admin') return <Navigate to="/tickets" replace />;

  const table = useMantineReactTable({
    columns,
    data: rows,
    rowCount,
    state: { isLoading: loading, pagination, sorting },
    manualPagination: true,
    manualSorting: true,
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    enableColumnActions: false,
    enableFilters: false,
    enableGlobalFilter: false,
  });

  return (
    <Stack gap="md">
      <Title order={4}>Audit Log</Title>
      <Card p={0} style={{ overflow: 'hidden' }}>
        <MantineReactTable table={table} />
      </Card>
    </Stack>
  );
}
