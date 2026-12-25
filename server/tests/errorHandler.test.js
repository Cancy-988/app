import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { validate } from '../src/middlewares/validate.js';
import { ApiError } from '../src/utils/ApiError.js';
import { logger } from '../src/utils/logger.js';

// A throwaway app with one route that throws whatever the test hands it.
function appThatThrows(error) {
  const app = express();
  app.get('/', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

const castError = new mongoose.Error.CastError('ObjectId', 'abc', '_id');
const mongooseValidation = new mongoose.Error.ValidationError();
mongooseValidation.addError(
  'company',
  new mongoose.Error.ValidatorError({ path: 'company', message: 'Company is required' }),
);
const duplicateKey = Object.assign(new Error('E11000 dup key: email'), { code: 11000 });

describe('errorHandler', () => {
  it.each([
    ['ApiError', new ApiError(409, 'Taken', { code: 'EMAIL_TAKEN' }), 409, 'EMAIL_TAKEN'],
    ['ZodError', z.string().safeParse(1).error, 400, 'VALIDATION_ERROR'],
    ['Mongoose ValidationError', mongooseValidation, 400, 'VALIDATION_ERROR'],
    ['CastError', castError, 400, 'INVALID_ID'],
    ['duplicate key', duplicateKey, 409, 'DUPLICATE'],
    ['JWT error', new jwt.TokenExpiredError('jwt expired', new Date()), 401, 'UNAUTHENTICATED'],
  ])('maps %s', async (name, error, status, code) => {
    const response = await request(appThatThrows(error)).get('/');

    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ success: false, code });
  });

  it('hides the details of an unexpected error and logs them', async () => {
    const log = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const response = await request(appThatThrows(new Error('secret internals'))).get('/');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      message: 'Something went wrong on our side. Please try again.',
      code: 'INTERNAL_ERROR',
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining('secret internals'));
    log.mockRestore();
  });
});

describe('validate', () => {
  const app = express();
  const schema = z.strictObject({ name: z.string().trim().min(1, 'Name is required') });
  app.get('/', validate(schema, 'query'), (req, res) => res.json(req.query));
  app.use(errorHandler);

  it('replaces the query with the parsed result', async () => {
    const response = await request(app).get('/?name=%20Asha%20');

    expect(response.body).toEqual({ name: 'Asha' });
  });

  it('names the bad and unknown fields', async () => {
    const response = await request(app).get('/?name=%20&user=abc');

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'name', message: 'Name is required' },
      { field: 'user', message: 'Unknown field' },
    ]);
  });
});
