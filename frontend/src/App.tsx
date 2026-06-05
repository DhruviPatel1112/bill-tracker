import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Menu, Home } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import { appRoutes } from './routes/routeConfig';

function AppShell() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-600 border-t-transparent" />
      </div>
    );
  }

  const publicRoutes = appRoutes.filter((r) => !r.protected);
  const protectedRoutes = appRoutes.filter((r) => r.protected);

  const isPublicPath = publicRoutes.some((r) => location.pathname === r.path);

  if (!user && !isPublicPath) {
    return <Navigate to="/login" replace />;
  }

  if (user && isPublicPath) {
    return <Navigate to="/dashboard" replace />;
  }

  if (!user) {
    return (
      <Routes>
        {publicRoutes.map(({ path, element }) => (
          <Route key={path} path={path} element={element} />
        ))}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="min-h-screen flex-1 lg:ml-60">
        {/* Mobile top bar — matches sidebar palette */}
        <div className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-violet-900/40 bg-[#130f2a] px-4 lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-md p-1 text-violet-400 hover:bg-violet-500/15 hover:text-violet-200"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600 shadow-sm shadow-violet-900/50">
              <Home className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-violet-100">BillTracker</span>
          </div>
        </div>

        <Routes>
          {protectedRoutes.map(({ path, element }) => (
            <Route key={path} path={path} element={element} />
          ))}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}
