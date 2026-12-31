import { Navigate, Route, Routes } from 'react-router-dom';
import WorkspaceLayout from './layouts/WorkspaceLayout';
import LandingPage from './pages/LandingPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/AuthPages';
import {
  AdminDashboard,
  UserDashboard,
} from './pages/DashboardPages';
import ResumePage from './pages/ResumePage';
import AnalysisPage from './pages/AnalysisPage';
import HistoryPage from './pages/HistoryPage';
import LearningPage from './pages/LearningPage';
import ProgressPage from './pages/ProgressPage';
import ProfilePage from './pages/ProfilePage';
import AdminRolesPage from './pages/AdminRolesPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminActivityPage from './pages/AdminActivityPage';
import AdminSkillsPage from './pages/AdminSkillsPage';
import AdminCoursesPage from './pages/AdminCoursesPage';
import AdminAssessmentsPage from './pages/AdminAssessmentsPage';
import ProtectedRoute from './components/ProtectedRoute';
import CookieConsent from './components/CookieConsent';
import {
  CookiesPage,
  PrivacyPage,
  TermsPage,
} from './pages/LegalPages';
import ContactPage from './pages/ContactPage';
import QuizPage from './pages/QuizPage';
import RoleComparisonPage from './pages/RoleComparisonPage';
import ReportPage from './pages/ReportPage';
import SkillAnalyticsPage from './pages/SkillAnalyticsPage';

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/cookies" element={<CookiesPage />} />

        <Route element={<ProtectedRoute allowedRoles={['USER', 'ADMIN']} />}>
          <Route path="/app" element={<WorkspaceLayout />}>
            <Route index element={<UserDashboard />} />
            <Route path="resume" element={<ResumePage />} />
            <Route path="analysis" element={<AnalysisPage />} />
            <Route path="learning" element={<LearningPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="quiz" element={<QuizPage />} />
            <Route path="compare" element={<RoleComparisonPage />} />
            <Route path="report" element={<ReportPage />} />
            <Route path="analytics" element={<SkillAnalyticsPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<WorkspaceLayout admin />}>
            <Route index element={<AdminDashboard />} />
            <Route path="roles" element={<AdminRolesPage />} />
            <Route path="skills" element={<AdminSkillsPage />} />
            <Route path="courses" element={<AdminCoursesPage />} />
            <Route path="assessments" element={<AdminAssessmentsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="activity" element={<AdminActivityPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <CookieConsent />
    </>
  );
}