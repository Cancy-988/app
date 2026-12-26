import { useId } from 'react';

const CONTROL =
  'w-full rounded-lg border bg-card px-3 text-sm focus:border-foreground focus:outline-none disabled:bg-muted';

/** Label, control, hint and error as one unit, so every form is spaced and announced alike. */
export default function Field({
  label,
  error,
  hint,
  as: Control = 'input',
  className = '',
  ...props
}) {
  const id = useId();
  const noteId = `${id}-note`;
  const height = Control === 'textarea' ? 'min-h-20 py-2' : 'h-9';

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-[12.5px] font-medium">
        {label}
      </label>
      <Control
        id={id}
        className={`${CONTROL} ${height} ${error ? 'border-danger' : 'border-border'}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        {...props}
      />
      {(error || hint) && (
        <p
          id={noteId}
          role={error ? 'alert' : undefined}
          className={`mt-1 text-xs ${error ? 'text-danger' : 'text-muted-foreground'}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}
