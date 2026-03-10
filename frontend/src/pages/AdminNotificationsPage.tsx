import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Divider,
  Group,
  NumberInput,
  PasswordInput,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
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

type Recipient = { id: string; email: string; is_active: boolean };

export function AdminNotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientInput, setRecipientInput] = useState('');
  const [secretInputs, setSecretInputs] = useState({ slack_webhook_url: '', smtp_password: '' });

  const load = async () => {
    try {
      const res = await fetchJson<{ settings: NotificationSettings; recipients: Recipient[] }>(
        '/api/admin/notifications',
      );
      setSettings(res.settings);
      setRecipients(res.recipients);
    } catch {
      toast.error('Failed to load notification settings');
    }
  };

  useEffect(() => {
    if (user?.role !== 'admin') return;
    load();
  }, [user?.role]);

  if (user?.role !== 'admin') return <Navigate to="/tickets" replace />;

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

  if (!settings) return <Text>Loading...</Text>;

  return (
    <Stack gap="md">
      <Title order={4}>Notifications</Title>

      <Card>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          {/* Slack */}
          <Stack gap="sm">
            <Switch
              checked={settings.slack_enabled}
              onChange={(e) => setSettings((s) => (s ? { ...s, slack_enabled: e.target.checked } : s))}
              label="Enable Slack"
            />
            <TextInput
              label="Slack Channel Name"
              value={settings.slack_channel_name ?? ''}
              onChange={(e) => setSettings((s) => (s ? { ...s, slack_channel_name: e.target.value } : s))}
            />
            <PasswordInput
              label={`Slack Webhook URL${settings.slack_webhook_configured ? ' (configured)' : ''}`}
              value={secretInputs.slack_webhook_url}
              placeholder="Set new webhook URL"
              onChange={(e) => setSecretInputs((v) => ({ ...v, slack_webhook_url: e.target.value }))}
            />
            <Switch
              checked={settings.status_slack_done_blocked_only}
              onChange={(e) =>
                setSettings((s) => (s ? { ...s, status_slack_done_blocked_only: e.target.checked } : s))
              }
              label="Slack only for Done/Blocked status events"
            />
          </Stack>

          {/* Email */}
          <Stack gap="sm">
            <Switch
              checked={settings.email_enabled}
              onChange={(e) => setSettings((s) => (s ? { ...s, email_enabled: e.target.checked } : s))}
              label="Enable Email"
            />
            <TextInput
              label="SMTP Host"
              value={settings.smtp_host ?? ''}
              onChange={(e) => setSettings((s) => (s ? { ...s, smtp_host: e.target.value } : s))}
            />
            <NumberInput
              label="SMTP Port"
              value={settings.smtp_port ?? ''}
              onChange={(v) =>
                setSettings((s) => (s ? { ...s, smtp_port: v !== '' ? Number(v) : null } : s))
              }
            />
            <TextInput
              label="SMTP User"
              value={settings.smtp_user ?? ''}
              onChange={(e) => setSettings((s) => (s ? { ...s, smtp_user: e.target.value } : s))}
            />
            <PasswordInput
              label={`SMTP Password${settings.smtp_password_configured ? ' (configured)' : ''}`}
              value={secretInputs.smtp_password}
              placeholder="Set new SMTP password"
              onChange={(e) => setSecretInputs((v) => ({ ...v, smtp_password: e.target.value }))}
            />
            <TextInput
              label="SMTP From"
              value={settings.smtp_from ?? ''}
              onChange={(e) => setSettings((s) => (s ? { ...s, smtp_from: e.target.value } : s))}
            />
          </Stack>
        </SimpleGrid>

        <Button mt="md" onClick={saveSettings}>Save Settings</Button>
      </Card>

      <Card>
        <Title order={5} mb="sm">Recipients</Title>
        <Group gap="sm" mb="md">
          <TextInput
            style={{ flex: 1 }}
            placeholder="Recipient email"
            value={recipientInput}
            onChange={(e) => setRecipientInput(e.target.value)}
          />
          <Button onClick={addRecipient}>Add</Button>
        </Group>
        <Stack gap={0}>
          {recipients.map((r) => (
            <div key={r.id}>
              <Divider />
              <Group justify="space-between" py="xs">
                <div>
                  <Text size="sm">{r.email}</Text>
                  <Text size="xs" c="dimmed">{r.is_active ? 'active' : 'inactive'}</Text>
                </div>
                <Button color="red" variant="subtle" size="xs" onClick={() => removeRecipient(r.email)}>
                  Remove
                </Button>
              </Group>
            </div>
          ))}
        </Stack>
      </Card>
    </Stack>
  );
}
