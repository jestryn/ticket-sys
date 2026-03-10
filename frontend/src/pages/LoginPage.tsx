import { useEffect } from 'react';
import { Box, Button, Card, Center, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

type FormValues = z.infer<typeof schema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { login, user } = useAuth();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (user) navigate('/tickets');
  }, [user, navigate]);

  const onSubmit = async (values: FormValues) => {
    try {
      await login(values.email, values.password);
      navigate('/tickets');
      toast.success('Logged in');
    } catch {
      toast.error('Login failed');
    }
  };

  return (
    <Center mih="100vh" p="md">
      <Card w="100%" maw={420}>
        <Stack gap="sm">
          <Box>
            <Title order={3} mb={4}>Ticket Portal Login</Title>
            <Text size="sm" c="dimmed">Sign in with seeded or admin-created credentials.</Text>
          </Box>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Stack gap="sm">
              <TextInput
                label="Email"
                autoComplete="email"
                error={errors.email?.message}
                {...register('email')}
              />
              <PasswordInput
                label="Password"
                autoComplete="current-password"
                error={errors.password?.message}
                {...register('password')}
              />
              <Button type="submit" loading={isSubmitting} fullWidth mt="xs">
                Sign In
              </Button>
            </Stack>
          </form>
        </Stack>
      </Card>
    </Center>
  );
}
