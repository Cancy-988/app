import { toast } from 'sonner';
import { errorMessage, fieldErrors } from './api.js';

/**
 * Puts server field errors under their inputs; anything without a visible input becomes a toast.
 * `rename` maps API field names to form field names.
 */
export function showServerErrors(error, setError, formFields, rename = {}) {
  let shown = false;
  for (const { field, message } of fieldErrors(error)) {
    const name = rename[field] ?? field;
    if (name in formFields) {
      setError(name, { message }, { shouldFocus: !shown });
      shown = true;
    }
  }
  if (!shown) toast.error(errorMessage(error));
}
