import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { Landing } from '../pages/Landing';

const Login = lazy(() => import('../pages/Login').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('../pages/Register').then((m) => ({ default: m.Register })));
const Home = lazy(() => import('../pages/Home').then((m) => ({ default: m.Home })));
const Providers = lazy(() => import('../pages/Providers').then((m) => ({ default: m.Providers })));
const Billing = lazy(() => import('../pages/Billing').then((m) => ({ default: m.Billing })));
const Campaigns = lazy(() => import('../pages/Campaigns').then((m) => ({ default: m.Campaigns })));
const MicroTools = lazy(() => import('../pages/MicroTools').then((m) => ({ default: m.MicroTools })));

function RouteFallback() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'var(--rb-background)',
      }}
    >
      <span className="spinner" style={{ width: '28px', height: '28px', borderWidth: '3px' }} />
    </div>
  );
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  if (!isInitialized) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          background: 'var(--rb-background)',
        }}
      >
        <span className="spinner" style={{ width: '28px', height: '28px', borderWidth: '3px' }} />
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  if (!isInitialized) {
    return null;
  }

  let fallbackDest = '/app';
  if (typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('redirect');
    if (param && param.startsWith('/') && !param.startsWith('//')) {
      fallbackDest = param;
    }
  }

  return !isAuthenticated ? <>{children}</> : <Navigate to={fallbackDest} replace />;
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public Landing, Tools & Billing Pages */}
        <Route path="/" element={<Landing />} />
        <Route path="/billing" element={<Billing />} />
        <Route path="/tools" element={<MicroTools />} />
        <Route path="/tools/:toolSlug" element={<MicroTools />} />

        {/* Auth routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />

        {/* Protected Workspace / Studio routes */}
        <Route
          path="/app"
          element={
            <PrivateRoute>
              <Home />
            </PrivateRoute>
          }
        />
        <Route
          path="/app/*"
          element={
            <PrivateRoute>
              <Home />
            </PrivateRoute>
          }
        />
        <Route
          path="/studio"
          element={
            <PrivateRoute>
              <Home />
            </PrivateRoute>
          }
        />
        <Route
          path="/providers"
          element={
            <PrivateRoute>
              <Providers />
            </PrivateRoute>
          }
        />
        <Route
          path="/campaigns"
          element={
            <PrivateRoute>
              <Campaigns />
            </PrivateRoute>
          }
        />

        {/* Catch all - redirect to landing */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Suspense>
  );
}
