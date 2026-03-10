import { Badge } from '@mantine/core';

const statusColors: Record<string, string> = {
  Submitted: 'gray',
  Triaged: 'blue',
  'In Progress': 'indigo',
  'Waiting on Requester': 'yellow',
  Blocked: 'red',
  Done: 'green',
  Canceled: 'gray',
};

export function StatusChip({ status }: { status: string }) {
  return (
    <Badge size="sm" color={statusColors[status] ?? 'gray'} variant="light">
      {status}
    </Badge>
  );
}
