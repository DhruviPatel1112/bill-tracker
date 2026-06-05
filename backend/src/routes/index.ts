import { Express, Router } from 'express';
import authRouter from './auth.routes';
import billRouter from './bill.routes';
import budgetRouter from './budget.routes';

interface RouteConfig {
  path: string;
  router: Router;
}

const routeConfigs: RouteConfig[] = [
  { path: '/auth', router: authRouter },
  { path: '/bills', router: billRouter },
  { path: '/budget', router: budgetRouter },
];

export const registerRoutes = (app: Express): void => {
  routeConfigs.forEach(({ path, router }) => {
    app.use(`/api${path}`, router);
  });

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
};
