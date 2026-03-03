import { useEffect, useState } from 'react';
import { Box, Card, CardContent, Stack, Typography, useMediaQuery } from '@mui/material';
import {
  DataGrid,
  type GridColDef,
  type GridPaginationModel,
  type GridSortModel,
} from '@mui/x-data-grid';
import { Navigate } from 'react-router-dom';
import { fetchJson } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';

export function AdminAuditPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isNarrowLayout = useMediaQuery('(max-width:900px)');
  const [rows, setRows] = useState<any[]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({ page: 0, pageSize: 25 });
  const [sortModel, setSortModel] = useState<GridSortModel>([{ field: 'created_at', sort: 'desc' }]);
  const [loading, setLoading] = useState(false);

  const columns: GridColDef[] = [
    { field: 'created_at', headerName: 'Created', minWidth: 180, flex: 1 },
    { field: 'actor_email', headerName: 'Actor', minWidth: 180, flex: 1 },
    { field: 'actor_type', headerName: 'Actor Type', width: 130 },
    { field: 'event_type', headerName: 'Event', minWidth: 200, flex: 1 },
    { field: 'entity_type', headerName: 'Entity Type', width: 140 },
    { field: 'entity_id', headerName: 'Entity ID', minWidth: 220, flex: 1 },
  ];

  const load = async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(paginationModel.page + 1),
        pageSize: String(paginationModel.pageSize),
        sortField: sortModel[0]?.field ?? 'created_at',
        sortDirection: sortModel[0]?.sort ?? 'desc',
      });
      const result = await fetchJson<{ rows: any[]; total: number }>(`/api/admin/audit?${query.toString()}`);
      setRows(result.rows);
      setRowCount(result.total);
    } catch {
      toast.error('Failed to load audit log');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') {
      return;
    }
    load();
  }, [paginationModel.page, paginationModel.pageSize, sortModel, user?.role]);

  if (user?.role !== 'admin') {
    return <Navigate to="/tickets" replace />;
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h5">Audit Log</Typography>
      <Card>
        <CardContent sx={{ p: { xs: 1, sm: 2 }, '&:last-child': { pb: { xs: 1, sm: 2 } } }}>
          <Box sx={{ width: '100%', overflowX: 'auto' }}>
            <DataGrid
              key={isNarrowLayout ? 'audit-grid-mobile' : 'audit-grid-desktop'}
              autoHeight
              rows={rows}
              columns={columns}
              loading={loading}
              rowCount={rowCount}
              paginationMode="server"
              sortingMode="server"
              paginationModel={paginationModel}
              onPaginationModelChange={setPaginationModel}
              sortModel={sortModel}
              onSortModelChange={setSortModel}
              pageSizeOptions={[10, 25, 50]}
              sx={{ minWidth: 980, border: 'none' }}
            />
          </Box>
        </CardContent>
      </Card>
    </Stack>
  );
}
