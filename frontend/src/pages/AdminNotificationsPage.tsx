import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  Grid,
  Stack,
  Switch,
  TextField,
  Typography,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import { Navigate } from 'react-router-dom';
import { fetchJson, fetchJsonNoContent } from '../api/client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';

type NotificationSettings = {
  id: string;
  slack_enabled: boolean;
  slack_channel_name: string | null;
  email_enabled: boolean;
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_user: string | null;
  smtp_from: string | null;
  status_slack_done_blocked_only: boolean;
  slack_webhook_configured: boolean;
  smtp_password_configured: boolean;
};

type Recipient = {
  id: string;
  email: string;
  is_active: boolean;
};

export function AdminNotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientInput, setRecipientInput] = useState('');

  const [secretInputs, setSecretInputs] = useState({
    slack_webhook_url: '',
    smtp_password: '',
  });

  const load = async () => {
    try {
      const res = await fetchJson<{ settings: NotificationSettings; recipients: Recipient[] }>('/api/admin/notifications');
      setSettings(res.settings);
      setRecipients(res.recipients);
    } catch {
      toast.error('Failed to load notification settings');
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') {
      return;
    }
    load();
  }, [user?.role]);

  if (user?.role !== 'admin') {
    return <Navigate to="/tickets" replace />;
  }

  const saveSettings = async () => {
    if (!settings) return;
    try {
      await fetchJson('/api/admin/notifications', {
        method: 'PUT',
        body: JSON.stringify({
          ...settings,
          slack_webhook_url: secretInputs.slack_webhook_url || undefined,
          smtp_password: secretInputs.smtp_password || undefined,
        }),
      });
      toast.success('Notification settings saved');
      setSecretInputs({ slack_webhook_url: '', smtp_password: '' });
      await load();
    } catch {
      toast.error('Failed to save settings');
    }
  };

  const addRecipient = async () => {
    try {
      await fetchJsonNoContent('/api/admin/notifications/recipients', {
        method: 'POST',
        body: JSON.stringify({ email: recipientInput }),
      });
      setRecipientInput('');
      await load();
      toast.success('Recipient added');
    } catch {
      toast.error('Failed to add recipient');
    }
  };

  const removeRecipient = async (email: string) => {
    try {
      await fetchJsonNoContent('/api/admin/notifications/recipients', {
        method: 'DELETE',
        body: JSON.stringify({ email }),
      });
      await load();
      toast.success('Recipient removed');
    } catch {
      toast.error('Failed to remove recipient');
    }
  };

  if (!settings) {
    return <Typography>Loading...</Typography>;
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h5">Notifications</Typography>

      <Card>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.slack_enabled}
                    onChange={(e) => setSettings((s) => (s ? { ...s, slack_enabled: e.target.checked } : s))}
                  />
                }
                label="Enable Slack"
              />
              <TextField
                fullWidth
                sx={{ mt: 1 }}
                label="Slack Channel Name"
                value={settings.slack_channel_name ?? ''}
                onChange={(e) => setSettings((s) => (s ? { ...s, slack_channel_name: e.target.value } : s))}
              />
              <TextField
                fullWidth
                sx={{ mt: 1 }}
                label={`Slack Webhook URL ${settings.slack_webhook_configured ? '(configured)' : ''}`}
                type="password"
                value={secretInputs.slack_webhook_url}
                onChange={(e) =>
                  setSecretInputs((v) => ({
                    ...v,
                    slack_webhook_url: e.target.value,
                  }))
                }
                placeholder="Set new webhook URL"
              />
              <FormControlLabel
                sx={{ mt: 1 }}
                control={
                  <Switch
                    checked={settings.status_slack_done_blocked_only}
                    onChange={(e) =>
                      setSettings((s) =>
                        s ? { ...s, status_slack_done_blocked_only: e.target.checked } : s,
                      )
                    }
                  />
                }
                label="Slack only for Done/Blocked status events"
              />
            </Grid>

            <Grid item xs={12} md={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={settings.email_enabled}
                    onChange={(e) => setSettings((s) => (s ? { ...s, email_enabled: e.target.checked } : s))}
                  />
                }
                label="Enable Email"
              />
              <TextField
                fullWidth
                sx={{ mt: 1 }}
                label="SMTP Host"
                value={settings.smtp_host ?? ''}
                onChange={(e) => setSettings((s) => (s ? { ...s, smtp_host: e.target.value } : s))}
              />
              <TextField
                fullWidth
                sx={{ mt: 1 }}
                label="SMTP Port"
                type="number"
                value={settings.smtp_port ?? ''}
                onChange={(e) =>
                  setSettings((s) =>
                    s ? { ...s, smtp_port: e.target.value ? Number(e.target.value) : null } : s,
                  )
                }
              />
              <TextField
                fullWidth
                sx={{ mt: 1 }}
                label="SMTP User"
                value={settings.smtp_user ?? ''}
                onChange={(e) => setSettings((s) => (s ? { ...s, smtp_user: e.target.value } : s))}
              />
              <TextField
                fullWidth
                sx={{ mt: 1 }}
                label={`SMTP Password ${settings.smtp_password_configured ? '(configured)' : ''}`}
                type="password"
                value={secretInputs.smtp_password}
                onChange={(e) =>
                  setSecretInputs((v) => ({
                    ...v,
                    smtp_password: e.target.value,
                  }))
                }
                placeholder="Set new SMTP password"
              />
              <TextField
                fullWidth
                sx={{ mt: 1 }}
                label="SMTP From"
                value={settings.smtp_from ?? ''}
                onChange={(e) => setSettings((s) => (s ? { ...s, smtp_from: e.target.value } : s))}
              />
            </Grid>
          </Grid>

          <Button variant="contained" sx={{ mt: 2, width: { xs: '100%', sm: 'auto' } }} onClick={saveSettings}>
            Save Settings
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6">Recipients</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ my: 2 }}>
            <TextField
              fullWidth
              size="small"
              label="Recipient email"
              value={recipientInput}
              onChange={(e) => setRecipientInput(e.target.value)}
            />
            <Button variant="contained" onClick={addRecipient} sx={{ width: { xs: '100%', sm: 'auto' } }}>
              Add
            </Button>
          </Stack>
          <List>
            {recipients.map((r) => (
              <ListItem key={r.id} disableGutters sx={{ py: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={1}
                  sx={{ width: '100%' }}
                >
                  <ListItemText primary={r.email} secondary={r.is_active ? 'active' : 'inactive'} />
                  <Button color="error" onClick={() => removeRecipient(r.email)} size="small">
                    Remove
                  </Button>
                </Stack>
              </ListItem>
            ))}
          </List>
        </CardContent>
      </Card>
    </Stack>
  );
}
