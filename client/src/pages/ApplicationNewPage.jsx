import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import Button from '@/components/ui/Button.jsx';
import Modal from '@/components/ui/Modal.jsx';
import Panel from '@/components/ui/Panel.jsx';
import ApplicationForm from '@/features/applications/ApplicationForm.jsx';
import { useRefreshApplications } from '@/hooks/useApplications.js';
import { useTitle } from '@/hooks/useTitle.js';
import { api, getData } from '@/lib/api.js';

export default function ApplicationNewPage() {
  useTitle('New application');
  const navigate = useNavigate();
  const refresh = useRefreshApplications();
  const [duplicate, setDuplicate] = useState(null);

  const create = async (body) => {
    const application = getData(await api.post('/applications', body));
    refresh(application);
    toast.success('Application added');
    navigate(`/applications/${application.id}`);
  };

  return (
    <Panel title="New application" className="max-w-3xl">
      <ApplicationForm
        onSubmit={create}
        onCancel={() => navigate('/applications')}
        onDuplicate={(id, message) => setDuplicate({ id, message })}
      />
      <Modal
        open={duplicate !== null}
        onClose={() => setDuplicate(null)}
        title="Already tracked"
        description={duplicate?.message}
      >
        <div className="flex justify-end gap-2">
          <Button onClick={() => setDuplicate(null)}>Edit this one</Button>
          <Link
            to={`/applications/${duplicate?.id}`}
            className="inline-flex h-9 items-center rounded-lg bg-foreground px-3 text-[13px] font-medium text-background"
          >
            Open it
          </Link>
        </div>
      </Modal>
    </Panel>
  );
}
