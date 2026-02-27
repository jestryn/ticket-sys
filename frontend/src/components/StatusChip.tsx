import { Chip } from '@mui/material';

const statusColors: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info'> = {
  Submitted: 'default',
  Triaged: 'info',
  'In Progress': 'primary',
  'Waiting on Requester': 'warning',
  Blocked: 'error',
  Done: 'success',
  Canceled: 'default',
};

export function StatusChip({ status }: { status: string }) {
  return <Chip size="small" label={status} color={statusColors[status] ?? 'default'} />;
}
