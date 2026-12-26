import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { api, getData, onSessionExpired } from '@/lib/api.js';
import { AuthContext } from './auth.js';

const ME = ['me'];

async function fetchMe() {
  try {
    return getData(await api.get('/auth/me')).user;
  } catch (error) {
    if (error.response?.status === 401) return null;
    throw error; // server down: show an error, not the login page
  }
}

export default function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ME, queryFn: fetchMe, staleTime: Infinity });

  // Where the route guard sends someone who chose to leave. Unset when a session just expires.
  const [leftTo, setLeftTo] = useState(null);

  const setUser = useCallback(
    (user) => {
      setLeftTo(null);
      queryClient.setQueryData(ME, user);
    },
    [queryClient],
  );

  // Everything cached belongs to the old user, so the next one must not see it.
  const forget = useCallback(
    (destination = null) => {
      setLeftTo(destination);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME[0] });
      queryClient.setQueryData(ME, null);
    },
    [queryClient],
  );

  useEffect(() => {
    onSessionExpired(() => {
      if (!queryClient.getQueryData(ME)) return;
      forget();
      toast('Your session expired. Please sign in again.');
    });
  }, [queryClient, forget]);

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      forget('/login'); // signed out here even if the server cannot be reached
    }
  }, [forget]);

  const value = useMemo(
    () => ({
      user: me.data ?? null,
      isLoading: me.isPending,
      isError: me.isError,
      retry: me.refetch,
      setUser,
      signOut,
      forget,
      leftTo,
    }),
    [me.data, me.isPending, me.isError, me.refetch, setUser, signOut, forget, leftTo],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
