import { useEffect, useMemo, useState } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Grid,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Stack,
  Tab,
  Tabs,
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
  const [tab, setTab] = useState(0);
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
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
            <Box>
              <Typography variant="h5">{ticket.title}</Typography>
              <Typography variant="body2" color="text.secondary">
                {ticket.id} • {ticket.project_name}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center">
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

      <Card>
        <CardContent>
          <Tabs value={tab} onChange={(_, value) => setTab(value)}>
            <Tab label="Details" />
            <Tab label="Comments" />
            <Tab label="History" />
            <Tab label="Attachments" />
          </Tabs>
          <Divider sx={{ my: 2 }} />

          {tab === 0 && (
            <Stack spacing={2}>
              <Typography>{ticket.description}</Typography>
              <Typography variant="subtitle2">Business Impact</Typography>
              <Typography>
                {ticket.business_impact_level} - {ticket.business_impact_detail}
              </Typography>
              {ticket.steps_to_reproduce && (
                <>
                  <Typography variant="subtitle2">Steps to Reproduce</Typography>
                  <Typography>{ticket.steps_to_reproduce}</Typography>
                </>
              )}
              {ticket.expected_behavior && (
                <>
                  <Typography variant="subtitle2">Expected Behavior</Typography>
                  <Typography>{ticket.expected_behavior}</Typography>
                </>
              )}
              {ticket.actual_behavior && (
                <>
                  <Typography variant="subtitle2">Actual Behavior</Typography>
                  <Typography>{ticket.actual_behavior}</Typography>
                </>
              )}
              {ticket.environment && (
                <>
                  <Typography variant="subtitle2">Environment</Typography>
                  <Typography>{ticket.environment}</Typography>
                </>
              )}
            </Stack>
          )}

          {tab === 1 && (
            <Stack spacing={2}>
              <List>
                {comments.map((comment) => (
                  <ListItem
                    key={comment.id}
                    alignItems="flex-start"
                    sx={{
                      mb: 1,
                      borderRadius: 2,
                      border: '1px solid #e2e8f0',
                      backgroundColor: comment.visibility === 'internal' ? '#fff4e5' : '#fff',
                    }}
                    secondaryAction={
                      <Stack direction="row" spacing={1}>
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
                          <Button color="error" onClick={() => deleteComment(comment.id)}>
                            Delete
                          </Button>
                        ) : null}
                      </Stack>
                    }
                  >
                    <ListItemText
                      primary={
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="subtitle2">{comment.author_email}</Typography>
                          <Chip label={comment.visibility} size="small" />
                          <Typography variant="caption" color="text.secondary">
                            {new Date(comment.created_at).toLocaleString()}
                          </Typography>
                        </Stack>
                      }
                      secondary={<Typography sx={{ whiteSpace: 'pre-wrap' }}>{comment.body}</Typography>}
                    />
                  </ListItem>
                ))}
              </List>
              <Stack component="form" spacing={2} onSubmit={createComment}>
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
                  label="Comment"
                  fullWidth
                  multiline
                  minRows={3}
                  {...commentForm.register('body')}
                />
                <Button type="submit" variant="contained">
                  Add Comment
                </Button>
              </Stack>
            </Stack>
          )}

          {tab === 2 && (
            <List>
              {ticket.history.map((item) => (
                <ListItem key={item.id} sx={{ borderBottom: '1px solid #edf2f7' }}>
                  <ListItemText
                    primary={`${item.from_status ?? '(none)'} -> ${item.to_status}`}
                    secondary={`${item.actor_email} at ${new Date(item.created_at).toLocaleString()}`}
                  />
                </ListItem>
              ))}
            </List>
          )}

          {tab === 3 && (
            <Stack spacing={2}>
              <Button variant="outlined" component="label" disabled={uploading}>
                Upload Attachment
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
              <List>
                {ticket.attachments.map((attachment) => (
                  <ListItem key={attachment.id} sx={{ borderBottom: '1px solid #edf2f7' }}>
                    <ListItemText
                      primary={`${attachment.original_name} (${attachment.scan_status})`}
                      secondary={`${Math.round(attachment.size_bytes / 1024)} KB • ${attachment.uploaded_by_email}`}
                    />
                    <Button
                      href={fileDownloadUrl(attachment.id)}
                      disabled={attachment.scan_status !== 'Clean' || Boolean(attachment.deleted_at)}
                    >
                      Download
                    </Button>
                  </ListItem>
                ))}
              </List>
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
