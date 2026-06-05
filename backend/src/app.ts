import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { registerRoutes } from './routes';
import { errorHandler } from './middleware/error.middleware';

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());

// Vercel serverless: await DB connection on every request (cached after first connect)
if (process.env.VERCEL) {
  let connectionPromise: Promise<void> | null = null;
  app.use(async (_req: Request, _res: Response, next: NextFunction) => {
    try {
      if (mongoose.connection.readyState < 1) {
        connectionPromise = connectionPromise ?? connectDB();
        await connectionPromise;
        if (mongoose.connection.readyState < 1) connectionPromise = null;
      }
      next();
    } catch (err) {
      connectionPromise = null;
      next(err);
    }
  });
}

registerRoutes(app);
app.use(errorHandler);

export default app;
