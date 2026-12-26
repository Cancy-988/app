import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button.jsx';
import Field from '@/components/ui/Field.jsx';
import Options from '@/components/ui/Options.jsx';
import { CLOSED_STATUSES, JOB_TYPES, STATUSES, WORK_MODES } from '@/lib/constants.js';

const SORTS = [
  ['-updatedAt', 'Recently updated'],
  ['-appliedOn', 'Newest applied'],
  ['appliedOn', 'Oldest applied'],
  ['company', 'Company A to Z'],
  ['-company', 'Company Z to A'],
];
const CLOSED = CLOSED_STATUSES.join(',');

export default function Filters({ params, setParams, board }) {
  const [text, setText] = useState(params.q);
  const [seen, setSeen] = useState(params.q);
  // Keep the box in step when the address changes (back button, "Clear filters").
  if (params.q !== seen) {
    setSeen(params.q);
    if (params.q !== text.trim()) setText(params.q);
  }

  // Wait until typing pauses before searching.
  useEffect(() => {
    if (text.trim() === params.q) return undefined;
    const timer = setTimeout(() => setParams({ q: text.trim() }, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [text, params.q, setParams]);

  const select = (name) => ({
    as: 'select',
    value: params[name],
    onChange: (event) => setParams({ [name]: event.target.value }),
  });
  const filtered = params.q || params.status || params.jobType || params.workMode;

  return (
    <div className="grid grid-cols-2 items-end gap-2 md:grid-cols-3 xl:grid-cols-6">
      <Field
        label="Search"
        type="search"
        placeholder="company or role"
        maxLength={100}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {!board && (
        <Field label="Status" {...select('status')}>
          <option value="">All</option>
          <Options values={STATUSES} />
          <option value={CLOSED}>Closed</option>
        </Field>
      )}
      <Field label="Job type" {...select('jobType')}>
        <option value="">All</option>
        <Options values={JOB_TYPES} />
      </Field>
      <Field label="Work mode" {...select('workMode')}>
        <option value="">All</option>
        <Options values={WORK_MODES} />
      </Field>
      {!board && (
        <>
          <Field label="Sort" {...select('sort')}>
            {SORTS.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </Field>
          <Field label="Show" {...select('archived')}>
            <option value="false">Active list</option>
            <option value="true">Archived</option>
          </Field>
        </>
      )}
      {filtered && (
        <Button
          variant="ghost"
          onClick={() => setParams({ q: '', status: '', jobType: '', workMode: '' })}
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}
