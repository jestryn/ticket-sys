import { createTheme } from '@mui/material/styles';
import type { PaletteMode } from '@mui/material';

export function buildTheme(mode: PaletteMode) {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: '#0b5fff',
      },
      secondary: {
        main: '#00a676',
      },
      background: {
        default: isDark ? '#0f1720' : '#f3f7fb',
        paper: isDark ? '#16212d' : '#ffffff',
      },
    },
    typography: {
      fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif',
      h6: {
        fontWeight: 700,
      },
    },
    components: {
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            border: isDark ? '1px solid #2a3a4d' : '1px solid #d5e0ee',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            borderRight: isDark ? '1px solid #2a3a4d' : '1px solid #d5e0ee',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            textTransform: 'none',
            fontWeight: 600,
          },
        },
      },
    },
  });
}
