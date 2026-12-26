import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage, getData } from '@/lib/api.js';
import { localToday } from '@/lib/format.js';

export const useApplications = (params) =>
  useQuery({
    queryKey: ['applications', params],
    queryFn: () => api.get('/applications', { params }).then(getData),
    placeholderData: keepPreviousData,
  });

export const useApplication = (id) =>
  useQuery({
    queryKey: ['application', id],
    queryFn: () => api.get(`/applications/${id}`).then(getData),
  });

export function useStats() {
  const today = localToday();
  return useQuery({
    queryKey: ['stats', today],
    queryFn: () => api.get('/stats/overview', { params: { today } }).then(getData),
  });
}

/** After any write, every screen that could show the old data is refreshed. */
export function useRefreshApplications() {
  const queryClient = useQueryClient();
  return (application) => {
    if (application?.statusHistory) {
      queryClient.setQueryData(['application', application.id], application);
    }
    queryClient.invalidateQueries({ queryKey: ['applications'] });
    queryClient.invalidateQueries({ queryKey: ['stats'] });
  };
}

/** For one-click actions: a toast on success or failure. `request` returns an axios promise. */
export function useApplicationAction({ onDone } = {}) {
  const queryClient = useQueryClient();
  const refresh = useRefreshApplications();

  return useMutation({
    mutationFn: ({ request }) => request().then(getData),
    onSuccess: (data, { message }) => {
      refresh(data);
      toast.success(message);
      onDone?.(data);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      // The screen may be out of date (changed in another tab), so fetch it again.
      queryClient.invalidateQueries({ queryKey: ['application'] });
    },
  });
}
