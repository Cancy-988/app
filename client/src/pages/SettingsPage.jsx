import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import Button from '@/components/ui/Button.jsx';
import Field from '@/components/ui/Field.jsx';
import Modal from '@/components/ui/Modal.jsx';
import Panel from '@/components/ui/Panel.jsx';
import { useAuth } from '@/context/auth.js';
import { useTitle } from '@/hooks/useTitle.js';
import { api, errorMessage, getData } from '@/lib/api.js';
import { showServerErrors } from '@/lib/formErrors.js';
import { nameSchema, passwordSchema } from '@/schemas/forms.js';

function ProfileForm() {
  const { user, setUser } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(nameSchema), defaultValues: { name: user.name } });

  const submit = handleSubmit(async (values) => {
    try {
      setUser(getData(await api.patch('/auth/me', values)).user);
      toast.success('Name updated');
    } catch (error) {
      showServerErrors(error, setError, values);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-3">
      <Field label="Name" error={errors.name?.message} {...register('name')} />
      <Field
        label="Email"
        value={user.email}
        readOnly
        disabled
        hint="Your email is your sign-in and can't be changed here."
      />
      <Button type="submit" variant="solid" loading={isSubmitting} className="justify-self-end">
        Save name
      </Button>
    </form>
  );
}

function PasswordForm() {
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const field = (name) => ({ ...register(name), error: errors[name]?.message, type: 'password' });

  const submit = handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await api.patch('/auth/password', { currentPassword, newPassword });
      reset();
      toast.success('Password changed');
    } catch (error) {
      showServerErrors(error, setError, { currentPassword, newPassword });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-3">
      <Field
        label="Current password"
        autoComplete="current-password"
        {...field('currentPassword')}
      />
      <Field label="New password" autoComplete="new-password" {...field('newPassword')} />
      <Field
        label="Confirm new password"
        autoComplete="new-password"
        {...field('confirmPassword')}
      />
      <Button type="submit" variant="solid" loading={isSubmitting} className="justify-self-end">
        Change password
      </Button>
    </form>
  );
}

function DeleteAccount() {
  const { forget } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const close = () => {
    setOpen(false);
    setPassword('');
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    try {
      await api.delete('/auth/me', { data: { password } });
      toast.success('Account deleted');
      forget('/register');
    } catch (failure) {
      setError(errorMessage(failure));
      setPending(false);
    }
  };

  return (
    <>
      <p className="mb-3">
        Deleting your account removes every application and interview for good.
      </p>
      <Button variant="danger" onClick={() => setOpen(true)}>
        Delete account…
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Delete your account?"
        description="This can't be undone."
      >
        <form onSubmit={submit} className="grid gap-3">
          <Field
            label="Your password"
            type="password"
            autoComplete="current-password"
            value={password}
            error={error}
            onChange={(event) => setPassword(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" variant="danger" loading={pending} disabled={!password}>
              Delete account
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export default function SettingsPage() {
  useTitle('Settings');
  return (
    <div className="grid max-w-3xl gap-2">
      <h1 className="px-1 text-lg font-semibold">Settings</h1>
      <Panel title="Profile">
        <ProfileForm />
      </Panel>
      <Panel title="Password">
        <PasswordForm />
      </Panel>
      <Panel title="Delete account">
        <DeleteAccount />
      </Panel>
    </div>
  );
}
