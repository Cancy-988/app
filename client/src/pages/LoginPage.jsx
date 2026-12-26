import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import Button from '@/components/ui/Button.jsx';
import Field from '@/components/ui/Field.jsx';
import { useAuth } from '@/context/auth.js';
import { useTitle } from '@/hooks/useTitle.js';
import { api, errorMessage, getData } from '@/lib/api.js';
import { loginSchema } from '@/schemas/forms.js';
import AuthLayout from './AuthLayout.jsx';

export default function LoginPage() {
  useTitle('Sign in');
  const { setUser } = useAuth();
  const { search } = useLocation();
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    try {
      setUser(getData(await api.post('/auth/login', values)).user);
    } catch (error) {
      resetField('password');
      setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <AuthLayout title="Sign in">
      <form onSubmit={submit} noValidate className="grid gap-3">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {errors.root && (
          <p role="alert" className="text-danger">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" variant="solid" loading={isSubmitting}>
          Sign in
        </Button>
        <Link to={`/register${search}`} className="text-center underline">
          New here? Create an account
        </Link>
      </form>
    </AuthLayout>
  );
}
