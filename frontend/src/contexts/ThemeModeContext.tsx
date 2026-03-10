import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MantineProvider, type MantineColorScheme } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { mantineTheme } from '../theme';
import { useAuth } from './AuthContext';

type ThemeModeContextValue = {
  mode: MantineColorScheme;
  toggleMode: () => void;
};

const ThemeModeContext = createContext<ThemeModeContextValue | undefined>(undefined);

function getStoredMode(storageKey: string): MantineColorScheme {
  const stored = window.localStorage.getItem(storageKey);
  return stored === 'dark' ? 'dark' : 'light';
}

export function ThemeModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const storageKey = user ? `tp_theme_mode:user:${user.id}` : 'tp_theme_mode:guest';
  const [mode, setMode] = useState<MantineColorScheme>('light');

  useEffect(() => {
    setMode(getStoredMode(storageKey));
  }, [storageKey]);

  const toggleMode = useCallback(() => {
    setMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      window.localStorage.setItem(storageKey, next);
      return next;
    });
  }, [storageKey]);

  const value = useMemo(() => ({ mode, toggleMode }), [mode, toggleMode]);

  return (
    <ThemeModeContext.Provider value={value}>
      <MantineProvider theme={mantineTheme} forceColorScheme={mode as "light" | "dark"}>
        <Notifications position="bottom-right" />
        {children}
      </MantineProvider>
    </ThemeModeContext.Provider>
  );
}

export function useThemeMode() {
  const value = useContext(ThemeModeContext);
  if (!value) {
    throw new Error('useThemeMode must be used within ThemeModeProvider');
  }
  return value;
}
