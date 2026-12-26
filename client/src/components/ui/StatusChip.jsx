import { STATUS_DOTS } from '@/lib/constants.js';
import { label } from '@/lib/format.js';

export default function StatusChip({ status }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-xs whitespace-nowrap">
      <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_DOTS[status]}`} />
      {label(status)}
    </span>
  );
}
