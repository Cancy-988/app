/** Turns a ZodError into the `errors: [{ field, message }]` list of the envelope. */
export function toFieldErrors(zodError) {
  return zodError.issues.flatMap((issue) => {
    // A strict schema reports all unknown keys in one issue; name each of them.
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => ({
        field: [...issue.path, key].join('.'),
        message: 'Unknown field',
      }));
    }
    return [{ field: issue.path.join('.'), message: issue.message }];
  });
}
