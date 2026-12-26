import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import Button from '@/components/ui/Button.jsx';
import ConfirmDialog from '@/components/ui/ConfirmDialog.jsx';
import Modal from '@/components/ui/Modal.jsx';
import { useApplicationAction, useRefreshApplications } from '@/hooks/useApplications.js';
import { api, getData } from '@/lib/api.js';
import { NEXT_STATUSES } from '@/lib/constants.js';
import { label, localToday } from '@/lib/format.js';
import ApplicationForm from './ApplicationForm.jsx';

/** "Move to", edit, archive or restore, and delete. */
export default function ApplicationActions({ application }) {
  const { id, status, company, role, interviews, archivedAt } = application;
  const [dialog, setDialog] = useState(null);
  const navigate = useNavigate();
  const refresh = useRefreshApplications();
  const action = useApplicationAction();
  const removal = useApplicationAction({ onDone: () => navigate('/applications') });
  const url = `/applications/${id}`;

  const move = (to) =>
    action.mutate({
      // Leaving the wishlist records the person's own date, not the server's.
      request: () =>
        api.post(`${url}/status`, {
          to,
          ...(status === 'wishlist' && { appliedOn: localToday() }),
        }),
      message: `Moved to ${to}`,
    });

  const post = (path, message) =>
    action.mutate({ request: () => api.post(`${url}/${path}`), message });

  const save = async (body) => {
    refresh(getData(await api.patch(url, body)));
    toast.success('Application updated');
    setDialog(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!archivedAt && NEXT_STATUSES[status].length > 0 && (
        <select
          aria-label="Move to another status"
          value=""
          disabled={action.isPending}
          onChange={(event) => move(event.target.value)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-[13px] font-medium"
        >
          <option value="" disabled>
            Move to…
          </option>
          {NEXT_STATUSES[status].map((next) => (
            <option key={next} value={next}>
              {label(next)}
            </option>
          ))}
        </select>
      )}
      {archivedAt ? (
        <Button variant="solid" onClick={() => post('restore', 'Application restored')}>
          Restore
        </Button>
      ) : (
        <>
          <Button onClick={() => setDialog('edit')}>Edit</Button>
          <Button onClick={() => post('archive', 'Application archived')}>Archive</Button>
        </>
      )}
      <Button variant="ghost" onClick={() => setDialog('delete')}>
        Delete
      </Button>

      <Modal
        wide
        open={dialog === 'edit'}
        onClose={() => setDialog(null)}
        title="Edit application"
        description="Change the status with “Move to” instead."
      >
        <ApplicationForm
          application={application}
          onSubmit={save}
          onCancel={() => setDialog(null)}
          onDuplicate={(existingId, message) => toast.error(message)}
        />
      </Modal>
      <ConfirmDialog
        open={dialog === 'delete'}
        title={`Delete ${company} · ${role}?`}
        description={`This can't be undone. Its timeline${interviews.length ? ` and ${interviews.length} interview(s)` : ''} are deleted too.`}
        confirmLabel="Delete application"
        pending={removal.isPending}
        onConfirm={() =>
          removal.mutate({ request: () => api.delete(url), message: 'Application deleted' })
        }
        onClose={() => setDialog(null)}
      />
    </div>
  );
}
