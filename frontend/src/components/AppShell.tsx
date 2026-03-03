import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AppBar,
  Box,
  Drawer,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
  useMediaQuery,
} from '@mui/material';
import ConfirmationNumberIcon from '@mui/icons-material/ConfirmationNumber';
import DashboardIcon from '@mui/icons-material/Dashboard';
import GroupIcon from '@mui/icons-material/Group';
import FolderIcon from '@mui/icons-material/Folder';
import NotificationsIcon from '@mui/icons-material/Notifications';
import PolicyIcon from '@mui/icons-material/Policy';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import LogoutIcon from '@mui/icons-material/Logout';
import TuneIcon from '@mui/icons-material/Tune';
import MenuIcon from '@mui/icons-material/Menu';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useThemeMode } from '../contexts/ThemeModeContext';

const drawerWidth = 260;

type NavItem = {
  label: string;
  to: string;
  icon: ReactNode;
};

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const isDesktop = useMediaQuery('(min-width:900px)');
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuOpen = Boolean(menuAnchor);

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

  const handleOpenMenu = (event: React.MouseEvent<HTMLElement>) => {
    setMenuAnchor(event.currentTarget);
  };

  const handleCloseMenu = () => {
    setMenuAnchor(null);
  };

  const handleLogout = async () => {
    handleCloseMenu();
    await logout();
  };

  useEffect(() => {
    if (isDesktop) {
      setMobileNavOpen(false);
    }
  }, [isDesktop]);

  const closeMobileNav = () => setMobileNavOpen(false);

  const navList = (
    <List>
      {navItems.map((item) => (
        <ListItemButton
          component={Link}
          to={item.to}
          key={item.to}
          selected={location.pathname.startsWith(item.to)}
          onClick={closeMobileNav}
        >
          <ListItemIcon>{item.icon}</ListItemIcon>
          <ListItemText primary={item.label} />
        </ListItemButton>
      ))}
    </List>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar>
          {!isDesktop ? (
            <IconButton
              color="inherit"
              edge="start"
              onClick={() => setMobileNavOpen(true)}
              sx={{ mr: 1 }}
              aria-label="open navigation"
            >
              <MenuIcon />
            </IconButton>
          ) : null}
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Ticket Portal
          </Typography>
          <IconButton color="inherit" onClick={handleOpenMenu}>
            <AccountCircleIcon />
          </IconButton>
          <Menu
            anchorEl={menuAnchor}
            open={menuOpen}
            onClose={handleCloseMenu}
            transformOrigin={{ horizontal: 'right', vertical: 'top' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          >
            <Box sx={{ px: 2, py: 1.5, minWidth: 290 }}>
              <Typography variant="subtitle2">{user?.name ?? 'User'}</Typography>
              <Typography variant="body2" color="text.secondary">
                {user?.email}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Role: {user?.role}
              </Typography>
            </Box>
            <Divider />
            <MenuItem disabled>
              <ListItemIcon>
                <TuneIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="User Settings" secondary="System settings coming soon" />
            </MenuItem>
            <MenuItem
              onClick={() => {
                toggleMode();
                handleCloseMenu();
              }}
            >
              <ListItemIcon>
                {mode === 'dark' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
              </ListItemIcon>
              <ListItemText primary={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} />
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout}>
              <ListItemIcon>
                <LogoutIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Logout" />
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="temporary"
        open={mobileNavOpen}
        onClose={closeMobileNav}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            width: drawerWidth,
          },
        }}
      >
        <Toolbar />
        {navList}
      </Drawer>

      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
          },
        }}
      >
        <Toolbar />
        {navList}
      </Drawer>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          p: { xs: 1.5, sm: 2, md: 3 },
        }}
      >
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
}
