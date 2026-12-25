import { useEffect, useState } from 'react';
import { fetchHealth } from '@/lib/api.js';

const MESSAGES = {
  loading: 'Checking the server…',
  ok: 'Server and database are connected.',
  error: "We can't reach the server. Check your connection and try again.",
};

export default function App() {
  const [state, setState] = useState('loading');

  useEffect(() => {
    fetchHealth()
      .then(() => setState('ok'))
      .catch(() => setState('error'));
  }, []);

  return (
    <main className="p-8">
      <h1 className="text-lg font-semibold">ApplyTrail</h1>
      <p role="status">{MESSAGES[state]}</p>
    </main>
  );
}
