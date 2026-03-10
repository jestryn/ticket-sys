import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Group,
  MultiSelect,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { useParams } from 'react-router-dom';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { fetchJson, fetchJsonNoContent, uploadFile, fileDownloadUrl } from '../api/client';
import type { TicketComment, TicketDetail, User } from '../types/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { StatusChip } from '../components/StatusChip';

const commentSchema = z.object({
  visibility: z.enum(['public', 'internal']),
  body: z.string().min(1),
});

type CommentValues = z.infer<typeof commentSchema>;

const STATUSES = ['Submitted', 'Triaged', 'In Progress', 'Waiting on Requester', 'Blocked', 'Done', 'Canceled'];

export function TicketDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [uploading, setUploading] = useState(false);

  const commentForm = useForm<CommentValues>({
    resolver: zodResolver(commentSchema),
    defaultValues: { visibility: 'public', body: '' },
  });

  const canManage = user?.role === 'dev' || user?.role === 'admin';

  const loadTicket = async () => {
    if (!id) return;
    try {
      const data = await fetchJson<{ ticket: TicketDetail }>(`/api/tickets/${id}`);
      setTicket(data.ticket);
    } catch {
      toast.error('Failed to load ticket');
    }
  };

  const loadComments = async () => {
    if (!id) return;
    try {
      const data = await fetchJson<{ comments: TicketComment[] }>(`/api/tickets/${id}/comments`);
      setComments(data.comments);
    } catch {
      toast.error('Failed to load comments');
    }
  };

  const loadUsers = async () => {
    if (!canManage) return;
    try {
      const res = await fetchJson<{ users: User[] }>('/api/users');
      setUsers(res.users.filter((u) => u.is_active));
    } catch { /* no-op for requester */ }
  };

  useEffect(() => {
    loadTicket();
    loadComments();
    loadUsers();
  }, [id, canManage]);

  const createComment = commentForm.handleSubmit(async (values) => {
    if (!id) return;
    try {
      await fetchJson(`/api/tickets/${id}/comments`, {
        method: 'POST',
        body: JSON.stringify(values),
      });
      commentForm.reset({ visibility: 'public', body: '' });
      toast.success('Comment added');
      await loadComments();
    } catch {
      toast.error('Failed to add comment');
    }
  });

  const updateStatus = async (status: string | null) => {
    if (!id || !status) return;
    try {
      await fetchJsonNoContent(`/api/tickets/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ to_status: status }),
      });
      toast.success('Status updated');
      await loadTicket();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const reopen = async () => {
    if (!id) return;
    try {
      await fetchJsonNoContent(`/api/tickets/${id}/reopen`, { method: 'POST' });
      toast.success('Ticket reopened');
      await loadTicket();
    } catch {
      toast.error('Failed to reopen ticket');
    }
  };

  const assignUsers = async (ids: string[]) => {
    if (!id) return;
    try {
      await fetchJsonNoContent(`/api/tickets/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ user_ids: ids }),
      });
      toast.success('Assignees updated');
      await loadTicket();
    } catch {
      toast.error('Failed to assign users');
    }
  };

  const uploadAttachment = async (file: File) => {
    if (!id) return;
    setUploading(true);
    try {
      await uploadFile(`/api/tickets/${id}/attachments`, file);
      toast.success('Attachment uploaded, scan pending');
      await loadTicket();
    } catch {
      toast.error('Attachment upload failed');
    } finally {
      setUploading(false);
    }
  };

  const uploadCommentAttachment = async (commentId: string, file: File) => {
    setUploading(true);
    try {
      await uploadFile(`/api/comments/${commentId}/attachments`, file);
      toast.success('Comment attachment uploaded, scan pending');
      await loadTicket();
    } catch {
      toast.error('Comment attachment upload failed');
    } finally {
      setUploading(false);
    }
  };

  const deleteComment = async (commentId: string) => {
    try {
      await fetchJsonNoContent(`/api/comments/${commentId}`, { method: 'DELETE' });
      toast.success('Comment deleted');
      await loadComments();
    } catch {
      toast.error('Failed to delete comment');
    }
  };

  const assigneeIds = useMemo(
    () => ticket?.assignees.map((a) => a.id) ?? [],
    [ticket],
  );

  if (!ticket) return <Text>Loading...</Text>;

  return (
    <Stack gap="md">
      {/* Header */}
      <Card>
        <Group justify="space-between" align="flex-start" gap="md" wrap="wrap">
          <Box>
            <Title order={4}>{ticket.title}</Title>
            <Text size="sm" c="dimmed">{ticket.id} • {ticket.project_name}</Text>
          </Box>
          <Group gap="xs">
            <StatusChip status={ticket.status} />
            <Badge size="sm" color="blue" variant="light">{ticket.priority}</Badge>
            <Badge size="sm" variant="light">{ticket.type}</Badge>
          </Group>
        </Group>

        {canManage && (
          <Group mt="md" gap="sm" align="flex-end" wrap="wrap">
            <Select
              label="Change Status"
              placeholder="Select status"
              size="sm"
              data={STATUSES}
              value={null}
              onChange={updateStatus}
              style={{ minWidth: 200 }}
            />
            <MultiSelect
              label="Assignees"
              size="sm"
              data={users.map((u) => ({ value: u.id, label: `${u.name} (${u.email})` }))}
              value={assigneeIds}
              onChange={assignUsers}
              style={{ minWidth: 260, flex: 1 }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={reopen}
              disabled={!['Done', 'Canceled'].includes(ticket.status)}
            >
              Reopen
            </Button>
          </Group>
        )}
      </Card>

      {/* Two-column layout */}
      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md" style={{ alignItems: 'start' }}>
        <Stack gap="md">
          {/* Details */}
          <Card>
            <Title order={5} mb="md">Details</Title>
            <Stack gap={0}>
              <DetailField label="Description" value={ticket.description} />
              <DetailField label="Business Impact" value={`${ticket.business_impact_level} — ${ticket.business_impact_detail}`} />
              <DetailField label="Steps to Reproduce" value={ticket.steps_to_reproduce} />
              <DetailField label="Expected Behavior" value={ticket.expected_behavior} />
              <DetailField label="Actual Behavior" value={ticket.actual_behavior} />
              <DetailField label="Environment" value={ticket.environment} />
            </Stack>
          </Card>

          {/* Comments */}
          <Card>
            <Title order={5} mb="md">Comments</Title>
            <Stack gap="sm">
              {comments.length === 0 ? (
                <Text c="dimmed">No comments yet.</Text>
              ) : (
                comments.map((comment) => (
                  <Box
                    key={comment.id}
                    p="sm"
                    style={{
                      borderRadius: 8,
                      border: '1px solid var(--mantine-color-default-border)',
                      backgroundColor:
                        comment.visibility === 'internal'
                          ? 'var(--mantine-color-orange-light)'
                          : undefined,
                    }}
                  >
                    <Group justify="space-between" wrap="wrap" gap="xs" mb="xs">
                      <Group gap="xs">
                        <Text size="sm" fw={600}>{comment.author_email}</Text>
                        <Badge size="xs" variant="light">{comment.visibility}</Badge>
                        <Text size="xs" c="dimmed">{new Date(comment.created_at).toLocaleString()}</Text>
                      </Group>
                      <Group gap="xs">
                        <Button
                          component="label"
                          size="xs"
                          variant="subtle"
                          disabled={uploading}
                        >
                          Attach
                          <input
                            hidden
                            type="file"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) uploadCommentAttachment(comment.id, file);
                            }}
                          />
                        </Button>
                        {user?.role === 'admin' && (
                          <Button size="xs" color="red" variant="subtle" onClick={() => deleteComment(comment.id)}>
                            Delete
                          </Button>
                        )}
                      </Group>
                    </Group>
                    <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>{comment.body}</Text>
                  </Box>
                ))
              )}
            </Stack>

            <form onSubmit={createComment}>
              <Stack gap="sm" mt="md">
                <Select
                  label="Visibility"
                  size="sm"
                  data={
                    canManage
                      ? [{ value: 'public', label: 'public' }, { value: 'internal', label: 'internal' }]
                      : [{ value: 'public', label: 'public' }]
                  }
                  disabled={user?.role === 'requester'}
                  {...commentForm.register('visibility')}
                  onChange={(v) => commentForm.setValue('visibility', (v ?? 'public') as 'public' | 'internal')}
                  value={commentForm.watch('visibility')}
                />
                <Textarea
                  label="Add Comment"
                  minRows={3}
                  {...commentForm.register('body')}
                />
                <Button type="submit" style={{ alignSelf: 'flex-start' }}>Add Comment</Button>
              </Stack>
            </form>
          </Card>
        </Stack>

        <Stack gap="md">
          {/* Attachments */}
          <Card>
            <Group justify="space-between" align="center" mb="sm">
              <Title order={5}>Attachments</Title>
              <Button variant="outline" size="xs" component="label" disabled={uploading}>
                Upload
                <input
                  hidden
                  type="file"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadAttachment(file);
                  }}
                />
              </Button>
            </Group>
            <Stack gap={0}>
              {ticket.attachments.length === 0 ? (
                <Text c="dimmed">No attachments yet.</Text>
              ) : (
                ticket.attachments.map((attachment, index) => (
                  <Box key={attachment.id}>
                    {index > 0 && <Divider />}
                    <Group justify="space-between" py="xs" gap="xs" wrap="wrap">
                      <Box style={{ flex: 1, minWidth: 0 }}>
                        <Text size="sm" fw={600}>{attachment.original_name}</Text>
                        <Text size="xs" c="dimmed">
                          {attachment.scan_status} • {Math.round(attachment.size_bytes / 1024)} KB •{' '}
                          {attachment.uploaded_by_email}
                        </Text>
                      </Box>
                      <Button
                        component="a"
                        href={fileDownloadUrl(attachment.id)}
                        size="xs"
                        variant="subtle"
                        disabled={attachment.scan_status !== 'Clean' || Boolean(attachment.deleted_at)}
                      >
                        Download
                      </Button>
                    </Group>
                  </Box>
                ))
              )}
            </Stack>
          </Card>

          {/* Status History */}
          <Card>
            <Title order={5} mb="sm">Status History</Title>
            <Stack gap={0}>
              {ticket.history.length === 0 ? (
                <Text c="dimmed">No status history yet.</Text>
              ) : (
                ticket.history.map((item, index) => (
                  <Box key={item.id}>
                    {index > 0 && <Divider />}
                    <Box py="xs">
                      <Text size="sm" fw={600}>
                        {item.from_status ?? '(none)'} → {item.to_status}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {item.actor_email} • {new Date(item.created_at).toLocaleString()}
                      </Text>
                    </Box>
                  </Box>
                ))
              )}
            </Stack>
          </Card>
        </Stack>
      </SimpleGrid>
    </Stack>
  );
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  const hasValue = Boolean(value?.trim());
  return (
    <Box
      style={{
        display: 'grid',
        gridTemplateColumns: '200px minmax(0, 1fr)',
        gap: 12,
        padding: '12px 0',
        borderTop: '1px solid var(--mantine-color-default-border)',
      }}
    >
      <Text
        size="xs"
        fw={700}
        tt="uppercase"
        c="dimmed"
        style={{
          letterSpacing: '0.08em',
          backgroundColor: 'var(--mantine-color-default-hover)',
          borderRadius: 4,
          padding: '2px 8px',
          width: 'fit-content',
          height: 'fit-content',
        }}
      >
        {label}
      </Text>
      <Text
        size="sm"
        style={{ whiteSpace: 'pre-wrap' }}
        c={hasValue ? undefined : 'dimmed'}
        fs={hasValue ? undefined : 'italic'}
      >
        {hasValue ? value : 'Not provided'}
      </Text>
    </Box>
  );
}
