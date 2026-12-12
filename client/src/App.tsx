import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { ToastProvider } from './shared/ui/toast';
import { ComposePage } from './features/compose/view/ComposePage';
import { DashboardPage } from './features/dashboard/view/DashboardPage';
import { JobsPage } from './features/jobs/view/JobsPage';
import { PostDetailPage } from './features/posts/view/PostDetailPage';
import { PostsPage } from './features/posts/view/PostsPage';

export default function App() {
  return (
    <ToastProvider>
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="compose" element={<ComposePage />} />
          <Route path="posts" element={<PostsPage />} />
          <Route path="posts/:id" element={<PostDetailPage />} />
          <Route path="jobs" element={<JobsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </ToastProvider>
  );
}
