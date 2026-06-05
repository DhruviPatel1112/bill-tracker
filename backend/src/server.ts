import 'dotenv/config';
import app from './app';
import { connectDB } from './config/db';

const PORT = Number(process.env.PORT) || 5000;

// Local dev: connect then start HTTP server
// Vercel serverless: connection is handled per-request in app.ts middleware
if (!process.env.VERCEL) {
  connectDB()
    .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
    .catch((err: Error) => {
      console.error('Failed to connect to database:', err.message);
      process.exit(1);
    });
}

export default app;
