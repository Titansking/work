import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { AuthProvider, useAuth } from './features/auth/viewmodel/AuthProvider';
import { LoginPage } from './features/auth/view/LoginPage';
import { ComposePage } from './features/compose/view/ComposePage';
import { DashboardPage } from './features/dashboard/view/DashboardPage';
import { JobsPage } from './features/jobs/view/JobsPage';
import { PostDetailPage } from './features/posts/view/PostDetailPage';
import { PostsPage } from './features/posts/view/PostsPage';
import { Spinner } from './shared/ui/ui';
import { ToastProvider } from './shared/ui/toast';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="compose" element={<ComposePage />} />
              <Route path="posts" element={<PostsPage />} />
              <Route path="posts/:id" element={<PostDetailPage />} />
              <Route path="jobs" element={<JobsPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </ToastProvider>
  );
}
