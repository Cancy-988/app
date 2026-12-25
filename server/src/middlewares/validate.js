/** Replaces req.body, req.query or req.params with the parsed (trimmed, typed) result. */
export const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    // Throws ZodError on bad input; the error handler turns it into a 400.
    const value = schema.parse(req[source]);
    // Express 5 makes req.query a getter, so plain assignment would fail.
    Object.defineProperty(req, source, { value, writable: true, configurable: true });
    next();
  };
