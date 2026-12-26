import Panel from '@/components/ui/Panel.jsx';
import { STATUS_DOTS } from '@/lib/constants.js';
import { formatDateTime, label } from '@/lib/format.js';

export default function Timeline({ history }) {
  return (
    <Panel title="Timeline">
      <ol className="ml-1 border-l border-border">
        {[...history].reverse().map((entry) => (
          <li key={`${entry.at}-${entry.to}`} className="relative pb-3 pl-4 last:pb-0">
            <span
              aria-hidden="true"
              className={`absolute top-1.5 -left-1 size-2 rounded-full ${STATUS_DOTS[entry.to]}`}
            />
            <p>{entry.from ? `Moved to ${label(entry.to)}` : `Added as ${label(entry.to)}`}</p>
            <p className="text-xs text-muted-foreground">
              {formatDateTime(entry.at)}
              {entry.note && ` · ${entry.note}`}
            </p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
