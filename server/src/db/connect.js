import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

const CONNECTED = 1;

mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));

export async function connectDb(uri, dbName) {
  // dbName is an option, so the URI never has to be edited by string concatenation.
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
  logger.info(`MongoDB connected: ${mongoose.connection.host}`);
}

export const disconnectDb = () => mongoose.disconnect();

export const isDbConnected = () => mongoose.connection.readyState === CONNECTED;
