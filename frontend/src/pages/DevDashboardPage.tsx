import { useEffect, useState } from 'react';
import { Card, List, Loader, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { Navigate } from 'react-router-dom';
import { fetchJson } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';

export function DevDashboardPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    if (user?.role !== 'dev' && user?.role !== 'admin') return;
    fetchJson('/api/dev/dashboard')
      .then(setData)
      .catch(() => toast.error('Failed to load dashboard'));
  }, [toast, user?.role]);

  if (user?.role !== 'dev' && user?.role !== 'admin') {
    return <Navigate to="/tickets" replace />;
  }

  if (!data) {
    return <Loader />;
  }

  const bucketCards = [
    { title: 'Unassigned', key: 'unassigned' },
    { title: 'Assigned to Me', key: 'assignedToMe' },
    { title: 'Waiting on Requester', key: 'waitingOnRequester' },
    { title: 'Blocked', key: 'blocked' },
  ] as const;

  return (
    <Stack gap="md">
      <Title order={4}>Dev Dashboard</Title>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
        {bucketCards.map((card) => (
          <Card key={card.key}>
            <Text size="sm" c="dimmed" mb="xs" style={{ minHeight: '2.6em' }}>
              {card.title}
            </Text>
            <Title order={2} lh={1}>
              {data.counts[card.key]}
            </Title>
          </Card>
        ))}
      </SimpleGrid>

      <Card>
        <Title order={5} mb="sm">Recent Activity</Title>
        <List spacing="xs" listStyleType="none">
          {data.buckets.recentActivity.map((item: any) => (
            <List.Item key={item.id}>
              <Text size="sm" fw={500}>{item.title} ({item.status})</Text>
              <Text size="xs" c="dimmed">
                {item.project_name} • {new Date(item.updated_at).toLocaleString()}
              </Text>
            </List.Item>
          ))}
        </List>
      </Card>
    </Stack>
  );
}
