import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import Button from '@/components/ui/Button.jsx';
import Field from '@/components/ui/Field.jsx';
import Options from '@/components/ui/Options.jsx';
import { toCreatePayload, toFormValues, toUpdatePayload } from '@/lib/applicationPayload.js';
import { CURRENCIES, JOB_TYPES, PERIODS, SOURCES, STATUSES, WORK_MODES } from '@/lib/constants.js';
import { showServerErrors } from '@/lib/formErrors.js';
import { applicationSchema } from '@/schemas/forms.js';

const SERVER_NAMES = { 'compensation.min': 'payMin', 'compensation.max': 'payMax' };

/** Used to add (no `application`) and to edit. `onSubmit(body)` sends the request. */
export default function ApplicationForm({ application, onSubmit, onCancel, onDuplicate }) {
  const editing = Boolean(application);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    resolver: zodResolver(applicationSchema),
    defaultValues: toFormValues(application),
  });
  const status = useWatch({ control, name: 'status' });
  const field = (name) => ({ ...register(name), error: errors[name]?.message });

  const submit = handleSubmit(async (values) => {
    const body = editing ? toUpdatePayload(values, dirtyFields) : toCreatePayload(values);
    if (editing && Object.keys(body).length === 0) return onCancel();
    try {
      await onSubmit(body);
    } catch (error) {
      const existingId = error.response?.data?.meta?.existingId;
      if (existingId && onDuplicate) return onDuplicate(existingId, error.response.data.message);
      showServerErrors(error, setError, values, SERVER_NAMES);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
      <Field label="Company *" autoFocus {...field('company')} />
      <Field label="Role *" {...field('role')} />
      <Field label="Job type" as="select" {...field('jobType')}>
        <Options values={JOB_TYPES} />
      </Field>
      <Field label="Work mode" as="select" {...field('workMode')}>
        <Options values={WORK_MODES} />
      </Field>
      <Field label="Location" {...field('location')} />
      <Field label="Source" as="select" {...field('source')}>
        <Options values={SOURCES} />
      </Field>
      <Field label="Job link" type="url" placeholder="https://" {...field('jobUrl')} />
      {!editing && (
        <Field label="Status" as="select" {...field('status')}>
          <Options values={STATUSES} />
        </Field>
      )}
      {status !== 'wishlist' && <Field label="Applied on" type="date" {...field('appliedOn')} />}
      <Field label="Next follow-up" type="date" {...field('nextFollowUpOn')} />
      <Field label="Currency" as="select" {...field('currency')}>
        {CURRENCIES.map((currency) => (
          <option key={currency}>{currency}</option>
        ))}
      </Field>
      <Field label="Pay per" as="select" {...field('period')}>
        <Options values={PERIODS} />
      </Field>
      <Field label="Minimum pay" inputMode="numeric" {...field('payMin')} />
      <Field label="Maximum pay" inputMode="numeric" {...field('payMax')} />
      <Field label="Notes" as="textarea" className="sm:col-span-2" {...field('notes')} />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="solid" loading={isSubmitting}>
          Save application
        </Button>
      </div>
    </form>
  );
}
