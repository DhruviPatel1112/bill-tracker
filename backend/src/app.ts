import express from 'express';
import cors from 'cors';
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

registerRoutes(app);

app.use(errorHandler);

export default app;
