import 'dotenv/config';
import app from './app';
import { connectDB } from './config/db';

const PORT = Number(process.env.PORT) || 5000;

// Connect to DB on module load (works for both local server and Vercel serverless)
connectDB().catch((err: Error) => {
  console.error('Failed to connect to database:', err.message);
  if (!process.env.VERCEL) process.exit(1);
});

// Only start a real HTTP server when running locally (Vercel handles this itself)
if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

// Export for Vercel serverless
export default app;
