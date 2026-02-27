import { useEffect, useState } from 'react';
import { Card, CardContent, Grid, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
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
      <Grid container spacing={2}>
        {bucketCards.map((card) => (
          <Grid item xs={12} md={3} key={card.key}>
            <Card>
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  {card.title}
                </Typography>
                <Typography variant="h4">{data.counts[card.key]}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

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
