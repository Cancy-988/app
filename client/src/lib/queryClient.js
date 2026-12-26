import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      // Only a failure with no answer is worth repeating; a 404 will stay a 404.
      retry: (count, error) => !error.response && count < 1,
    },
  },
});
