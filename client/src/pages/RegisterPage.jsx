import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import Button from '@/components/ui/Button.jsx';
import Field from '@/components/ui/Field.jsx';
import { useAuth } from '@/context/auth.js';
import { useTitle } from '@/hooks/useTitle.js';
import { api, errorCode, getData } from '@/lib/api.js';
import { showServerErrors } from '@/lib/formErrors.js';
import { registerSchema } from '@/schemas/forms.js';
import AuthLayout from './AuthLayout.jsx';

export default function RegisterPage() {
  useTitle('Create account');
  const { setUser } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });
  const field = (name) => ({ ...register(name), error: errors[name]?.message });

  const submit = handleSubmit(async (values) => {
    const { name, email, password } = values;
    try {
      setUser(getData(await api.post('/auth/register', { name, email, password })).user);
    } catch (error) {
      if (errorCode(error) === 'EMAIL_TAKEN') {
        setError('email', { message: error.response.data.message }, { shouldFocus: true });
      } else showServerErrors(error, setError, values);
    }
  });

  return (
    <AuthLayout title="Create account">
      <form onSubmit={submit} noValidate className="grid gap-3">
        <Field label="Name" autoComplete="name" autoFocus {...field('name')} />
        <Field label="Email" type="email" autoComplete="email" {...field('email')} />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="8 to 72 characters, with a letter and a number"
          {...field('password')}
        />
        <Field
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          {...field('confirmPassword')}
        />
        <Button type="submit" variant="solid" loading={isSubmitting}>
          Create account
        </Button>
        <Link to="/login" className="text-center underline">
          Already have an account? Sign in
        </Link>
      </form>
    </AuthLayout>
  );
}
