import { useEffect, useMemo, useState } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  List,
  ListItem,
  MenuItem,
  Stack,
  TextField,
  Typography,
  Chip,
} from '@mui/material';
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
    defaultValues: {
      visibility: 'public',
      body: '',
    },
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
    } catch {
      // no-op for requester
    }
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

  const updateStatus = async (status: string) => {
    if (!id) return;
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

  const assignUsers = async (selected: User[]) => {
    if (!id) return;
    try {
      await fetchJsonNoContent(`/api/tickets/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ user_ids: selected.map((u) => u.id) }),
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

  const selectedAssignees = useMemo(() => {
    if (!ticket) return [] as User[];
    return users.filter((u) => ticket.assignees.some((a) => a.id === u.id));
  }, [ticket, users]);

  if (!ticket) {
    return <Typography>Loading...</Typography>;
  }

  return (
    <Stack spacing={2}>
      <Card>
        <CardContent sx={sectionCardContentSx}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
            <Box>
              <Typography variant="h5">{ticket.title}</Typography>
              <Typography variant="body2" color="text.secondary">
                {ticket.id} • {ticket.project_name}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" rowGap={1}>
              <StatusChip status={ticket.status} />
              <Chip label={ticket.priority} color="info" size="small" />
              <Chip label={ticket.type} size="small" />
            </Stack>
          </Stack>

          {canManage && (
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} md={4}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Change Status"
                  value=""
                  onChange={(e) => updateStatus(e.target.value)}
                >
                  {[
                    'Submitted',
                    'Triaged',
                    'In Progress',
                    'Waiting on Requester',
                    'Blocked',
                    'Done',
                    'Canceled',
                  ].map((status) => (
                    <MenuItem key={status} value={status}>
                      {status}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} md={6}>
                <Autocomplete
                  multiple
                  options={users}
                  getOptionLabel={(u) => `${u.name} (${u.email})`}
                  value={selectedAssignees}
                  onChange={(_, value) => assignUsers(value)}
                  renderInput={(params) => <TextField {...params} size="small" label="Assignees" />}
                />
              </Grid>
              <Grid item xs={12} md={2}>
                <Button
                  fullWidth
                  variant="outlined"
                  onClick={reopen}
                  disabled={!['Done', 'Canceled'].includes(ticket.status)}
                >
                  Reopen
                </Button>
              </Grid>
            </Grid>
          )}
        </CardContent>
      </Card>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(0, 1fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Stack spacing={2}>
          <Card>
            <CardContent sx={sectionCardContentSx}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Details
              </Typography>
              <Stack>
                <DetailField label="Description" value={ticket.description} />
                <DetailField
                  label="Business Impact"
                  value={`${ticket.business_impact_level} - ${ticket.business_impact_detail}`}
                />
                <DetailField label="Steps to Reproduce" value={ticket.steps_to_reproduce} />
                <DetailField label="Expected Behavior" value={ticket.expected_behavior} />
                <DetailField label="Actual Behavior" value={ticket.actual_behavior} />
                <DetailField label="Environment" value={ticket.environment} />
              </Stack>
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={sectionCardContentSx}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Comments
              </Typography>
              <List disablePadding>
                {comments.length === 0 ? (
                  <Typography color="text.secondary">No comments yet.</Typography>
                ) : (
                  comments.map((comment, index) => (
                    <ListItem
                      key={comment.id}
                      alignItems="flex-start"
                      disableGutters
                      sx={{
                        mb: index === comments.length - 1 ? 0 : 1.5,
                        p: 1.5,
                        borderRadius: 2,
                        border: '1px solid',
                        borderColor: 'divider',
                        backgroundColor:
                          comment.visibility === 'internal'
                            ? 'rgba(245, 124, 0, 0.08)'
                            : 'background.paper',
                      }}
                    >
                      <Box sx={{ width: '100%' }}>
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          justifyContent="space-between"
                          alignItems={{ xs: 'flex-start', sm: 'center' }}
                          spacing={1}
                        >
                          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                            <Typography variant="subtitle2">{comment.author_email}</Typography>
                            <Chip label={comment.visibility} size="small" />
                            <Typography variant="caption" color="text.secondary">
                              {new Date(comment.created_at).toLocaleString()}
                            </Typography>
                          </Stack>
                          <Stack direction="row" spacing={1} flexWrap="wrap">
                            <Button component="label" size="small" disabled={uploading}>
                              Attach
                              <input
                                hidden
                                type="file"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    uploadCommentAttachment(comment.id, file);
                                  }
                                }}
                              />
                            </Button>
                            {user?.role === 'admin' ? (
                              <Button
                                color="error"
                                onClick={() => deleteComment(comment.id)}
                                size="small"
                              >
                                Delete
                              </Button>
                            ) : null}
                          </Stack>
                        </Stack>
                        <Typography sx={{ whiteSpace: 'pre-wrap', mt: 1.5 }}>
                          {comment.body}
                        </Typography>
                      </Box>
                    </ListItem>
                  ))
                )}
              </List>

              <Stack component="form" spacing={2} onSubmit={createComment} sx={{ mt: 2 }}>
                <TextField
                  select
                  label="Visibility"
                  size="small"
                  fullWidth
                  {...commentForm.register('visibility')}
                  disabled={user?.role === 'requester'}
                >
                  <MenuItem value="public">public</MenuItem>
                  {(user?.role === 'dev' || user?.role === 'admin') && (
                    <MenuItem value="internal">internal</MenuItem>
                  )}
                </TextField>
                <TextField
                  label="Add Comment"
                  fullWidth
                  multiline
                  minRows={3}
                  {...commentForm.register('body')}
                />
                <Button type="submit" variant="contained" sx={{ alignSelf: 'flex-start' }}>
                  Add Comment
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Stack>

        <Stack spacing={2}>
          <Card>
            <CardContent sx={sectionCardContentSx}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'stretch', sm: 'center' }}
                sx={{ mb: 1.5 }}
              >
                <Typography variant="h6">Attachments</Typography>
                <Button
                  variant="outlined"
                  component="label"
                  disabled={uploading}
                  size="small"
                  sx={{ alignSelf: { xs: 'stretch', sm: 'auto' } }}
                >
                  Upload
                  <input
                    hidden
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        uploadAttachment(file);
                      }
                    }}
                  />
                </Button>
              </Stack>
              <List disablePadding>
                {ticket.attachments.length === 0 ? (
                  <Typography color="text.secondary">No attachments yet.</Typography>
                ) : (
                  ticket.attachments.map((attachment, index) => (
                    <ListItem
                      key={attachment.id}
                      disableGutters
                      sx={{
                        flexDirection: { xs: 'column', sm: 'row' },
                        alignItems: { xs: 'flex-start', sm: 'center' },
                        gap: 1,
                        py: 1.25,
                        borderTop: index === 0 ? 'none' : '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {attachment.original_name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {attachment.scan_status} • {Math.round(attachment.size_bytes / 1024)} KB •{' '}
                          {attachment.uploaded_by_email}
                        </Typography>
                      </Box>
                      <Button
                        href={fileDownloadUrl(attachment.id)}
                        disabled={
                          attachment.scan_status !== 'Clean' || Boolean(attachment.deleted_at)
                        }
                        size="small"
                        sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
                      >
                        Download
                      </Button>
                    </ListItem>
                  ))
                )}
              </List>
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={sectionCardContentSx}>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Status History
              </Typography>
              <List disablePadding>
                {ticket.history.length === 0 ? (
                  <Typography color="text.secondary">No status history yet.</Typography>
                ) : (
                  ticket.history.map((item, index) => (
                    <ListItem
                      key={item.id}
                      disableGutters
                      sx={{
                        py: 1.25,
                        borderTop: index === 0 ? 'none' : '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {item.from_status ?? '(none)'} -&gt; {item.to_status}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.actor_email} • {new Date(item.created_at).toLocaleString()}
                        </Typography>
                      </Box>
                    </ListItem>
                  ))
                )}
              </List>
            </CardContent>
          </Card>
        </Stack>
      </Box>
    </Stack>
  );
}

const sectionCardContentSx = {
  p: { xs: 2, sm: 2.5 },
  '&:last-child': {
    pb: { xs: 2, sm: 2.5 },
  },
};

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  const hasValue = Boolean(value && value.trim());

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '220px minmax(0, 1fr)' },
        gap: 1.5,
        py: 1.5,
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Typography
        variant="overline"
        sx={{
          fontWeight: 700,
          letterSpacing: '0.08em',
          color: 'text.secondary',
          backgroundColor: 'action.hover',
          borderRadius: 1,
          px: 1,
          py: 0.25,
          width: 'fit-content',
          height: 'fit-content',
        }}
      >
        {label}
      </Typography>
      <Typography
        sx={{
          whiteSpace: 'pre-wrap',
          color: hasValue ? 'text.primary' : 'text.secondary',
          fontStyle: hasValue ? 'normal' : 'italic',
        }}
      >
        {hasValue ? value : 'Not provided'}
      </Typography>
    </Box>
  );
}
