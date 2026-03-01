import { createTheme } from '@mui/material/styles';
import type { PaletteMode } from '@mui/material';

export function buildTheme(mode: PaletteMode) {
  const isDark = mode === 'dark';
  const paperBg = isDark ? '#16212d' : '#ffffff';
  const inputBorder = isDark ? '#3b4c61' : '#b8c7db';
  const inputBorderHover = isDark ? '#5d738d' : '#8ea6c4';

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
        paper: paperBg,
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
      MuiTextField: {
        defaultProps: {
          variant: 'outlined',
          size: 'small',
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: {
            fontWeight: 500,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: paperBg,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: inputBorder,
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: inputBorderHover,
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderWidth: 2,
            },
          },
          notchedOutline: {
            '& legend > span': {
              paddingLeft: 4,
              paddingRight: 4,
            },
          },
        },
      },
      MuiAutocomplete: {
        defaultProps: {
          size: 'small',
        },
      },
    },
  });
}
