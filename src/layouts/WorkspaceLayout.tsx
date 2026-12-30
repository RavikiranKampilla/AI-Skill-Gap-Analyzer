import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  FileDown,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import Brand from '../components/Brand';
import { useAuth } from '../context/AuthContext';

const nav = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard, end: true },
  { label: 'Resume', to: '/app/resume', icon: FileText },
  { label: 'Role & gap', to: '/app/analysis', icon: BriefcaseBusiness },
  { label: 'Skill assessment', to: '/app/quiz', icon: ClipboardCheck },
  { label: 'Role comparison', to: '/app/compare', icon: GitCompareArrows },
  { label: 'Learning', to: '/app/learning', icon: BookOpen },
  { label: 'Progress', to: '/app/progress', icon: ChartNoAxesCombined },
  { label: 'Skill analytics', to: '/app/analytics', icon: BarChart3 },
  { label: 'Reports', to: '/app/report', icon: FileDown },
  { label: 'Profile', to: '/app/profile', icon: UserRound },
];

const adminNav = [
  { label: 'Admin overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Role catalog', to: '/admin/roles', icon: BriefcaseBusiness },
  { label: 'User access', to: '/admin/users', icon: ShieldCheck },
  { label: 'Analysis activity', to: '/admin/activity', icon: Activity },
];

export default function WorkspaceLayout({
  admin = false,
}: {
  admin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const navigation = admin ? adminNav : nav;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'US';

  return (
    <div className="workspace-shell">
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <Brand />
          <button
            className="icon-btn mobile-close"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="nav-label">
          {admin ? 'ADMINISTRATION' : 'WORKSPACE'}
        </div>

        <nav>
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                end={!!item.end}
                to={item.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-link">
            <CircleHelp size={17} />
            Help & support
          </div>

          <button className="nav-link signout" onClick={handleLogout}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      {open && (
        <button
          className="mobile-scrim"
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <main className="workspace-main">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>

          <div className="breadcrumb">
            {admin ? 'ADMIN WORKSPACE' : 'CAREER READINESS WORKSPACE'}
          </div>

          <div className="top-user">
            <div className="avatar">{initials}</div>
            <span>{user?.name || 'Account'}</span>
            <ChevronDown size={15} />
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}