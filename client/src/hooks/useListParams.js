import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { JOB_TYPES, STATUSES, WORK_MODES } from '@/lib/constants.js';

const DEFAULTS = {
  view: 'list',
  q: '',
  status: '',
  jobType: '',
  workMode: '',
  sort: '-updatedAt',
  archived: 'false',
  page: '1',
};
const SORTS = ['-updatedAt', 'updatedAt', '-appliedOn', 'appliedOn', 'company', '-company'];

// A hand-edited address falls back to the default instead of showing an error.
const VALID = {
  view: (value) => value === 'list' || value === 'board',
  q: (value) => value.length <= 100,
  status: (value) => value.split(',').every((status) => STATUSES.includes(status)),
  jobType: (value) => JOB_TYPES.includes(value),
  workMode: (value) => WORK_MODES.includes(value),
  sort: (value) => SORTS.includes(value),
  archived: (value) => value === 'true' || value === 'false',
  page: (value) => /^[1-9]\d{0,5}$/.test(value),
};

/** The list's filters live in the address, so reload, back and sharing a link all work. */
export function useListParams() {
  const [search, setSearch] = useSearchParams();

  const params = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(DEFAULTS).map(([key, fallback]) => {
          const value = search.get(key);
          return [key, value !== null && VALID[key](value) ? value : fallback];
        }),
      ),
    [search],
  );

  const setParams = useCallback(
    (changes, options) => {
      setSearch((current) => {
        const next = new URLSearchParams(current);
        // Any change other than the page itself starts again from page 1.
        for (const [key, value] of Object.entries({ page: '1', ...changes })) {
          if (value === DEFAULTS[key] || value === '') next.delete(key);
          else next.set(key, value);
        }
        return next;
      }, options);
    },
    [setSearch],
  );

  return [params, setParams];
}
