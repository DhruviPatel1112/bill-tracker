import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDB } from './config/db';
import { registerRoutes } from './routes';
import { errorHandler } from './middleware/error.middleware';

const app = express();

const allowedOrigins = [
  'http://localhost:5173',
  'https://frontend-dhruvi1109.vercel.app',
  ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL] : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin ${origin} not allowed`));
      }
    },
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
