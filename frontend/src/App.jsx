import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { queryClient } from '@/lib/queryClient';
import { AdminLayout } from './components/AdminLayout';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminApprovalsPage } from './pages/admin/AdminApprovalsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminLeadsPage } from './pages/admin/AdminLeadsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminToursPage } from './pages/admin/AdminToursPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { FirstChangePasswordPage } from './pages/FirstChangePasswordPage';
import { LoginPage } from './pages/LoginPage';
import { WorkspaceBoardPage } from './pages/workspace/WorkspaceBoardPage';
import {
  WorkspaceFinancePage,
  WorkspaceLeadsPage,
  WorkspaceRequestsPage,
  WorkspaceToursPage,
} from './pages/workspace/WorkspaceSubPages';

function FullScreenSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f7fa] text-sm font-medium text-slate-500">
      Đang khởi tạo phiên làm việc...
    </div>
  );
}

function GuestOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenSpinner />;
  if (user) {
    if (user.mustChangePassword) {
      return <Navigate to="/first-change-password" replace />;
    }
    return (
      <Navigate
        to={user.role === 'ADMIN' ? '/admin/dashboard' : '/workspace'}
        replace
      />
    );
  }
  return children;
}

function FirstChangeRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) {
    return (
      <Navigate
        to={user.role === 'ADMIN' ? '/admin/dashboard' : '/workspace'}
        replace
      />
    );
  }
  return children;
}

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) {
    return <Navigate to="/first-change-password" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === 'ADMIN' ? '/admin/dashboard' : '/workspace'}
        replace
      />
    );
  }
  return children;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.mustChangePassword) {
    return <Navigate to="/first-change-password" replace />;
  }
  return (
    <Navigate
      to={user.role === 'ADMIN' ? '/admin/dashboard' : '/workspace'}
      replace
    />
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />

          <Route
            path="/first-change-password"
            element={
              <FirstChangeRoute>
                <FirstChangePasswordPage />
              </FirstChangeRoute>
            }
          />

          {/* Executive View: Giám đốc / Admin */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="approvals" element={<AdminApprovalsPage />} />
            <Route path="leads" element={<AdminLeadsPage />} />
            <Route path="tours" element={<AdminToursPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
          </Route>

          {/* Employee View: Workspace & Task Execution */}
          <Route
            path="/workspace"
            element={
              <ProtectedRoute
                allowedRoles={['SALE', 'DIEU_HANH', 'KE_TOAN', 'QUAN_LY']}
              >
                <WorkspaceLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<WorkspaceBoardPage />} />
            <Route
              path="leads"
              element={
                <ProtectedRoute allowedRoles={['SALE', 'QUAN_LY']}>
                  <WorkspaceLeadsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="finance"
              element={
                <ProtectedRoute allowedRoles={['KE_TOAN', 'QUAN_LY']}>
                  <WorkspaceFinancePage />
                </ProtectedRoute>
              }
            />
            <Route path="requests" element={<WorkspaceRequestsPage />} />
            <Route path="tours" element={<WorkspaceToursPage />} />
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </QueryClientProvider>
  );
}
