import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import type { AppRoute } from '../types';

const Login = lazy(() => import('../pages/Login'));
const Register = lazy(() => import('../pages/Register'));
const HouseholdDashboard = lazy(() => import('../pages/HouseholdDashboard'));

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
    </div>
  );
}

function wrap(el: React.ReactNode) {
  return <Suspense fallback={<Spinner />}>{el}</Suspense>;
}

function DashboardRedirect() {
  const now = new Date();
  return <Navigate to={`/dashboard/${now.getFullYear()}/${now.getMonth() + 1}`} replace />;
}

export const appRoutes: AppRoute[] = [
  { path: '/login', element: wrap(<Login />), protected: false, layout: 'minimal' },
  { path: '/register', element: wrap(<Register />), protected: false, layout: 'minimal' },
  { path: '/dashboard', element: <DashboardRedirect />, protected: true, layout: 'sidebar' },
  {
    path: '/dashboard/:year/:month',
    element: wrap(<HouseholdDashboard />),
    protected: true,
    layout: 'sidebar',
  },
];
