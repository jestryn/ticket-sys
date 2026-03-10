import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AppShell as MantineAppShell,
  Avatar,
  Box,
  Burger,
  Divider,
  Group,
  Menu,
  NavLink,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import {
  IconTicket,
  IconLayoutDashboard,
  IconUsers,
  IconFolder,
  IconBell,
  IconShieldCheck,
  IconMoon,
  IconSun,
  IconLogout,
  IconSettings,
} from '@tabler/icons-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useThemeMode } from '../contexts/ThemeModeContext';

type NavItem = { label: string; to: string; icon: ReactNode };

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const isDesktop = useMediaQuery('(min-width: 900px)');
  const [opened, { toggle, close }] = useDisclosure(false);
  const [menuOpened, setMenuOpened] = useState(false);

  const navItems = useMemo<NavItem[]>(() => {
    if (!user) return [];
    const common: NavItem[] = [
      { label: 'Tickets', to: '/tickets', icon: <IconTicket size={18} /> },
    ];
    if (user.role === 'dev' || user.role === 'admin') {
      common.unshift({ label: 'Dev Dashboard', to: '/dev/dashboard', icon: <IconLayoutDashboard size={18} /> });
    }
    if (user.role === 'admin') {
      common.push(
        { label: 'Users', to: '/admin/users', icon: <IconUsers size={18} /> },
        { label: 'Projects', to: '/admin/projects', icon: <IconFolder size={18} /> },
        { label: 'Notifications', to: '/admin/notifications', icon: <IconBell size={18} /> },
        { label: 'Audit Log', to: '/admin/audit', icon: <IconShieldCheck size={18} /> },
      );
    }
    return common;
  }, [user]);

  useEffect(() => { if (isDesktop) close(); }, [isDesktop, close]);

  const nav = (
    <Stack gap={4} p="sm">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          component={Link}
          to={item.to}
          label={item.label}
          leftSection={item.icon}
          active={location.pathname.startsWith(item.to)}
          onClick={close}
          styles={{ root: { borderRadius: 8 } }}
        />
      ))}
    </Stack>
  );

  return (
    <MantineAppShell
      header={{ height: 56 }}
      navbar={{ width: 260, breakpoint: 'md', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <MantineAppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            {!isDesktop && (
              <Burger opened={opened} onClick={toggle} size="sm" aria-label="Toggle navigation" />
            )}
            <Title order={5}>Ticket Portal</Title>
          </Group>
          <Menu opened={menuOpened} onChange={setMenuOpened} position="bottom-end" withinPortal>
            <Menu.Target>
              <UnstyledButton>
                <Avatar radius="xl" size="sm" color="blue">
                  {user?.name?.[0]?.toUpperCase() ?? 'U'}
                </Avatar>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown miw={290}>
              <Box px="sm" py="xs">
                <Text size="sm" fw={600}>{user?.name ?? 'User'}</Text>
                <Text size="xs" c="dimmed">{user?.email}</Text>
                <Text size="xs" c="dimmed">Role: {user?.role}</Text>
              </Box>
              <Divider />
              <Menu.Item leftSection={<IconSettings size={16} />} disabled>
                User Settings — coming soon
              </Menu.Item>
              <Menu.Item
                leftSection={mode === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
                onClick={toggleMode}
              >
                {mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              </Menu.Item>
              <Divider />
              <Menu.Item
                color="red"
                leftSection={<IconLogout size={16} />}
                onClick={async () => { setMenuOpened(false); await logout(); }}
              >
                Logout
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </MantineAppShell.Header>
      <MantineAppShell.Navbar>{nav}</MantineAppShell.Navbar>
      <MantineAppShell.Main>{children}</MantineAppShell.Main>
    </MantineAppShell>
  );
}
