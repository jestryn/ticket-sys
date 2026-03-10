import { createTheme, type MantineColorsTuple } from '@mantine/core';

const blue: MantineColorsTuple = [
  '#e6eeff', '#ccdcff', '#99b9ff', '#6695ff', '#3372ff',
  '#0b5fff', '#0950d9', '#0742b3', '#05338c', '#032566',
];

const green: MantineColorsTuple = [
  '#e6fff7', '#ccffef', '#99ffe0', '#66ffd1', '#33ffc2',
  '#00a676', '#008f64', '#007853', '#006142', '#004a31',
];

export const mantineTheme = createTheme({
  colors: { blue, green },
  primaryColor: 'blue',
  primaryShade: 5,
  fontFamily: '"IBM Plex Sans", "Segoe UI", sans-serif',
  defaultRadius: 'md',

  components: {
    Button: {
      defaultProps: { radius: 10 },
      styles: { root: { fontWeight: 600 } },
    },
    Card: {
      defaultProps: { radius: 14, withBorder: true },
    },
    TextInput: { defaultProps: { size: 'sm' } },
    Select: { defaultProps: { size: 'sm' } },
    Textarea: { defaultProps: { size: 'sm' } },
    Autocomplete: { defaultProps: { size: 'sm' } },
    MultiSelect: { defaultProps: { size: 'sm' } },
    NumberInput: { defaultProps: { size: 'sm' } },
    PasswordInput: { defaultProps: { size: 'sm' } },
  },
});
