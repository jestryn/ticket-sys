import { useEffect, useState } from 'react';
import { Box, Card, CardContent, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { Navigate } from 'react-router-dom';
import { fetchJson } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';

export function DevDashboardPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    if (user?.role !== 'dev' && user?.role !== 'admin') {
      return;
    }
    fetchJson('/api/dev/dashboard')
      .then(setData)
      .catch(() => toast.error('Failed to load dashboard'));
  }, [toast, user?.role]);

  if (user?.role !== 'dev' && user?.role !== 'admin') {
    return <Navigate to="/tickets" replace />;
  }

  if (!data) {
    return <Typography>Loading...</Typography>;
  }

  const bucketCards = [
    { title: 'Unassigned', key: 'unassigned' },
    { title: 'Assigned to Me', key: 'assignedToMe' },
    { title: 'Waiting on Requester', key: 'waitingOnRequester' },
    { title: 'Blocked', key: 'blocked' },
  ] as const;

  return (
    <Stack spacing={2}>
      <Typography variant="h5">Dev Dashboard</Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
          gap: 2,
        }}
      >
        {bucketCards.map((card) => (
          <Card key={card.key} sx={{ display: 'flex', height: '100%' }}>
            <CardContent
              sx={{
                width: '100%',
                minHeight: 120,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <Typography
                variant="subtitle2"
                color="text.secondary"
                sx={{
                  minHeight: '2.6em',
                  display: 'flex',
                  alignItems: 'flex-start',
                }}
              >
                {card.title}
              </Typography>
              <Typography
                variant="h3"
                sx={{
                  mt: 'auto',
                  lineHeight: 1,
                  fontSize: { xs: '2rem', md: '2.25rem' },
                }}
              >
                {data.counts[card.key]}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Recent Activity
          </Typography>
          <List>
            {data.buckets.recentActivity.map((item: any) => (
              <ListItem key={item.id}>
                <ListItemText
                  primary={`${item.title} (${item.status})`}
                  secondary={`${item.project_name} • ${new Date(item.updated_at).toLocaleString()}`}
                />
              </ListItem>
            ))}
          </List>
        </CardContent>
      </Card>
    </Stack>
  );
}
