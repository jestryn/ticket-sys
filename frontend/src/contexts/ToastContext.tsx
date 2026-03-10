import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { notifications } from '@mantine/notifications';

type ToastContextValue = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const value = useMemo<ToastContextValue>(
    () => ({
      success: (message: string) =>
        notifications.show({ message, color: 'green', autoClose: 4000 }),
      error: (message: string) =>
        notifications.show({ message, color: 'red', autoClose: 4000 }),
      info: (message: string) =>
        notifications.show({ message, color: 'blue', autoClose: 4000 }),
    }),
    [],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return value;
}
