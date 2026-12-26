import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import Button from '@/components/ui/Button.jsx';
import ConfirmDialog from '@/components/ui/ConfirmDialog.jsx';
import Field from '@/components/ui/Field.jsx';
import Modal from '@/components/ui/Modal.jsx';
import Options from '@/components/ui/Options.jsx';
import Panel from '@/components/ui/Panel.jsx';
import { useApplicationAction, useRefreshApplications } from '@/hooks/useApplications.js';
import { api, getData } from '@/lib/api.js';
import { CLOSED_STATUSES, INTERVIEW_OUTCOMES, INTERVIEW_TYPES } from '@/lib/constants.js';
import { formatDateTime, label, toDateTimeInput } from '@/lib/format.js';
import { showServerErrors } from '@/lib/formErrors.js';
import { interviewSchema } from '@/schemas/forms.js';

function InterviewForm({ applicationId, interview, onClose }) {
  const refresh = useRefreshApplications();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(interviewSchema),
    defaultValues: {
      round: interview?.round ?? '',
      type: interview?.type ?? 'video',
      scheduledAt: interview ? toDateTimeInput(interview.scheduledAt) : '',
      durationMins: String(interview?.durationMins ?? ''),
      outcome: interview?.outcome ?? 'pending',
      notes: interview?.notes ?? '',
    },
  });
  const field = (name) => ({ ...register(name), error: errors[name]?.message });

  const submit = handleSubmit(async (values) => {
    const body = {
      ...values,
      // The browser reads the input as local time; toISOString adds the time zone.
      scheduledAt: new Date(values.scheduledAt).toISOString(),
      durationMins: values.durationMins ? Number(values.durationMins) : null,
    };
    const base = `/applications/${applicationId}/interviews`;
    try {
      const request = interview ? api.patch(`${base}/${interview.id}`, body) : api.post(base, body);
      refresh(getData(await request));
      toast.success(interview ? 'Interview updated' : 'Interview added');
      onClose();
    } catch (error) {
      showServerErrors(error, setError, values);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
      <Field label="Round *" autoFocus {...field('round')} />
      <Field label="Type" as="select" {...field('type')}>
        <Options values={INTERVIEW_TYPES} />
      </Field>
      <Field label="Date and time *" type="datetime-local" {...field('scheduledAt')} />
      <Field label="Minutes" inputMode="numeric" {...field('durationMins')} />
      <Field label="Outcome" as="select" {...field('outcome')}>
        <Options values={INTERVIEW_OUTCOMES} />
      </Field>
      <Field label="Notes" as="textarea" className="sm:col-span-2" {...field('notes')} />
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="solid" loading={isSubmitting}>
          Save interview
        </Button>
      </div>
    </form>
  );
}

export default function InterviewSection({ application }) {
  // null = closed, {} = adding, an interview = editing it
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const action = useApplicationAction({ onDone: () => setRemoving(null) });

  const readOnly = Boolean(application.archivedAt);
  const canAdd = !readOnly && !['wishlist', ...CLOSED_STATUSES].includes(application.status);

  const remove = () =>
    action.mutate({
      request: () => api.delete(`/applications/${application.id}/interviews/${removing.id}`),
      message: 'Interview removed',
    });

  return (
    <Panel
      title="Interviews"
      action={canAdd && <Button onClick={() => setEditing({})}>Add interview</Button>}
    >
      {application.interviews.length === 0 && (
        <p className="text-muted-foreground">No interviews yet.</p>
      )}
      <ul className="divide-y divide-border">
        {application.interviews.map((interview) => (
          <li key={interview.id} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{interview.round}</p>
              <p className="text-xs text-muted-foreground">
                {formatDateTime(interview.scheduledAt)} · {label(interview.type)} ·{' '}
                {label(interview.outcome)}
              </p>
            </div>
            {!readOnly && (
              <>
                <Button
                  variant="ghost"
                  aria-label={`Edit ${interview.round}`}
                  onClick={() => setEditing(interview)}
                >
                  <Pencil size={16} />
                </Button>
                <Button
                  variant="ghost"
                  aria-label={`Delete ${interview.round}`}
                  onClick={() => setRemoving(interview)}
                >
                  <Trash2 size={16} />
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit interview' : 'Add interview'}
        description="Times are in your own time zone."
      >
        <InterviewForm
          applicationId={application.id}
          interview={editing?.id ? editing : null}
          onClose={() => setEditing(null)}
        />
      </Modal>
      <ConfirmDialog
        open={removing !== null}
        title={`Delete ${removing?.round}?`}
        description="This can't be undone."
        confirmLabel="Delete interview"
        pending={action.isPending}
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </Panel>
  );
}
