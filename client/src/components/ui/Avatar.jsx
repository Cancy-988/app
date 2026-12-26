// The company's first letter. Neutral on purpose: colour is kept for status.
export default function Avatar({ name }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-display font-semibold uppercase"
    >
      {[...name][0]}
    </span>
  );
}
