import { useMemo, type ReactNode } from 'react';
import {
  AppBar,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Button,
} from '@mui/material';
import ConfirmationNumberIcon from '@mui/icons-material/ConfirmationNumber';
import DashboardIcon from '@mui/icons-material/Dashboard';
import GroupIcon from '@mui/icons-material/Group';
import FolderIcon from '@mui/icons-material/Folder';
import NotificationsIcon from '@mui/icons-material/Notifications';
import PolicyIcon from '@mui/icons-material/Policy';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const drawerWidth = 260;

type NavItem = {
  label: string;
  to: string;
  icon: ReactNode;
};

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { user, logout } = useAuth();

  const navItems = useMemo<NavItem[]>(() => {
    if (!user) {
      return [];
    }

    const common: NavItem[] = [{ label: 'Tickets', to: '/tickets', icon: <ConfirmationNumberIcon /> }];

    if (user.role === 'dev' || user.role === 'admin') {
      common.unshift({ label: 'Dev Dashboard', to: '/dev/dashboard', icon: <DashboardIcon /> });
    }

    if (user.role === 'admin') {
      common.push(
        { label: 'Users', to: '/admin/users', icon: <GroupIcon /> },
        { label: 'Projects', to: '/admin/projects', icon: <FolderIcon /> },
        { label: 'Notifications', to: '/admin/notifications', icon: <NotificationsIcon /> },
        { label: 'Audit Log', to: '/admin/audit', icon: <PolicyIcon /> },
      );
    }

    return common;
  }, [user]);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Ticket Portal
          </Typography>
          <Typography variant="body2" sx={{ mr: 2 }}>
            {user?.email}
          </Typography>
          <Button color="inherit" onClick={() => logout()}>
            Logout
          </Button>
        </Toolbar>
      </AppBar>
      <Drawer variant="permanent" sx={{ width: drawerWidth, '& .MuiDrawer-paper': { width: drawerWidth } }}>
        <Toolbar />
        <List>
          {navItems.map((item) => (
            <ListItemButton
              component={Link}
              to={item.to}
              key={item.to}
              selected={location.pathname.startsWith(item.to)}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
}
