export default function AuthLayout({ title, children }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <p className="mb-3 text-center text-lg font-semibold">ApplyTrail</p>
        <div className="rounded-xl border border-border bg-card p-5">
          <h1 className="mb-4 text-base font-semibold">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
