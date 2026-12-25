import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from './ui/components/ProtectedRoute.jsx';
import { FullPageLoader, Spinner } from './ui/components/Spinner.jsx';
import { AppShell } from './ui/components/AppShell.jsx';
import { LoginPage } from './pages/admin/Login.jsx';
import { ForbiddenPage } from './pages/admin/Forbidden.jsx';
import { HomePage } from './pages/Home.jsx';
import {
  StudentPortalPage,
  StudentPhaseHome,
  StudentLearnRoute,
  StudentProjectRoute,
  StudentLessonsReviewRoute,
  StudentCourseHistoryRoute,
  StudentSubmitRoute,
} from './pages/student/StudentPortal.jsx';
import { StudentSubmitHubPage } from './pages/student/StudentSubmitHubPage.jsx';
import { NotFoundPage } from './pages/NotFound.jsx';
import { PrivacyPage } from './pages/Privacy.jsx';
import { ErrorBoundary } from './ui/components/ErrorBoundary.jsx';
import {
  FEATURE_DRIVE_SUBMISSION_ENABLED,
  FEATURE_PROGRESS_REPORTS_ENABLED,
} from './config/features.js';
import { progressReportsPath } from './lib/reportsUrl.js';

const SpyPresentationPage = lazy(() =>
  import('./pages/SpyPresentationPage.jsx').then((m) => ({ default: m.SpyPresentationPage })),
);

const DashboardPage = lazy(() =>
  import('./pages/admin/Dashboard.jsx').then((m) => ({ default: m.DashboardPage })),
);
const ClassesPage = lazy(() =>
  import('./pages/admin/Classes.jsx').then((m) => ({ default: m.ClassesPage })),
);
const StudentsPage = lazy(() =>
  import('./pages/admin/Students.jsx').then((m) => ({ default: m.StudentsPage })),
);
const ReportsHubPage = lazy(() =>
  import('./pages/admin/ReportsHub.jsx').then((m) => ({ default: m.ReportsHubPage })),
);
const LessonsPage = lazy(() =>
  import('./pages/admin/Lessons.jsx').then((m) => ({ default: m.LessonsPage })),
);
const AnalyticsPage = lazy(() =>
  import('./pages/admin/AnalyticsPage.jsx').then((m) => ({ default: m.AnalyticsPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/admin/Settings.jsx').then((m) => ({ default: m.SettingsPage })),
);
const MiniGamesPage = lazy(() =>
  import('./pages/admin/MiniGames.jsx').then((m) => ({ default: m.MiniGamesPage })),
);
const SubmissionsPage = lazy(() =>
  import('./pages/admin/Submissions.jsx').then((m) => ({ default: m.SubmissionsPage })),
);

function LegacyFeedbackRedirect() {
  const { search } = useLocation();
  return <Navigate to={progressReportsPath(search)} replace />;
}

function LegacyReportsRedirect() {
  return <Navigate to="/admin/analytics" replace />;
}

function SubmissionsToReportsRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/admin/reports${search}`} replace />;
}

function AdminPageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite" aria-label="Đang tải trang...">
      <Spinner />
    </div>
  );
}

function prefetchAdminPages() {
  import('./pages/admin/Dashboard.jsx');
  import('./pages/admin/Classes.jsx');
  import('./pages/admin/Students.jsx');
  import('./pages/admin/ReportsHub.jsx');
  import('./pages/admin/Lessons.jsx');
  import('./pages/admin/AnalyticsPage.jsx');
  import('./pages/admin/Settings.jsx');
  import('./pages/admin/MiniGames.jsx');
  import('./pages/admin/Submissions.jsx');
}

function AdminLayout() {
  useEffect(() => {
    prefetchAdminPages();
  }, []);

  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<AdminPageFallback />}>
          <Outlet />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function AnalyticsEntry() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const legacyTab = params.get('tab');
  if (legacyTab && ['quiz', 'practice', 'scores'].includes(legacyTab)) {
    params.delete('tab');
    const query = params.toString();
    return <Navigate to={query ? `/admin/analytics?${query}` : '/admin/analytics'} replace />;
  }
  if (legacyTab && ['overview', 'compare', 'classes'].includes(legacyTab)) {
    params.set('tab', 'active');
    return <Navigate to={`/admin/analytics?${params.toString()}`} replace />;
  }
  return <AnalyticsPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/submit" element={<StudentSubmitHubPage />} />
      <Route
        path="/c/:classCode"
        element={
          <ErrorBoundary title="Cổng học sinh gặp sự cố" homeTo="/" variant="student">
            <StudentPortalPage />
          </ErrorBoundary>
        }
      >
        <Route index element={<StudentPhaseHome />} />
        <Route path="learn" element={<StudentLearnRoute />} />
        <Route path="project" element={<StudentProjectRoute />} />
        <Route path="lessons" element={<StudentLessonsReviewRoute />} />
        <Route path="history/:courseIndex" element={<StudentCourseHistoryRoute />} />
        <Route path="submit" element={<StudentSubmitRoute />} />
      </Route>

      <Route
        path="/present/spy/:sessionId"
        element={
          <ErrorBoundary title="Màn trình chiếu gặp sự cố" homeTo="/" variant="student">
            <Suspense fallback={<FullPageLoader label="Đang tải màn trình chiếu..." />}>
              <SpyPresentationPage />
            </Suspense>
          </ErrorBoundary>
        }
      />

      <Route path="/admin/login" element={<LoginPage />} />
      <Route path="/admin/forbidden" element={<ForbiddenPage />} />

      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="students" element={<StudentsPage />} />
        <Route
          path="reports"
          element={FEATURE_PROGRESS_REPORTS_ENABLED ? <ReportsHubPage /> : <LegacyReportsRedirect />}
        />
        <Route path="feedback" element={<LegacyFeedbackRedirect />} />
        <Route path="lessons" element={<LessonsPage />} />
        <Route path="games" element={<MiniGamesPage />} />
        {FEATURE_DRIVE_SUBMISSION_ENABLED ? (
          <Route
            path="submissions"
            element={
              FEATURE_PROGRESS_REPORTS_ENABLED ? <SubmissionsToReportsRedirect /> : <SubmissionsPage />
            }
          />
        ) : null}
        <Route path="analytics" element={<AnalyticsEntry />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="quiz" element={<Navigate to="/admin/analytics" replace />} />
        <Route path="scores" element={<Navigate to="/admin/analytics" replace />} />
      </Route>

      <Route path="/404" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  );
}
