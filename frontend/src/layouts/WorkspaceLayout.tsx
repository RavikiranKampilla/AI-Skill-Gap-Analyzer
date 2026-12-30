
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
import { useEffect, useRef, useState } from 'react';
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
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const navigation = admin ? adminNav : nav;

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);
    setProfileMenuOpen(false);

    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const displayName = user?.name?.trim() || 'Account';
  const displayEmail = user?.email || '';

  const initials =
    displayName !== 'Account'
      ? displayName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0])
          .join('')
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

          <div className="top-user-menu" ref={profileMenuRef}>
            <button
              type="button"
              className={`top-user ${profileMenuOpen ? 'profile-menu-active' : ''}`}
              onClick={() => setProfileMenuOpen((current) => !current)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              aria-label="Open account menu"
            >
              <div className="avatar">{initials}</div>
              <span>{displayName}</span>
              <ChevronDown
                size={15}
                className={profileMenuOpen ? 'profile-chevron-open' : ''}
              />
            </button>

            {profileMenuOpen && (
              <div className="profile-dropdown" role="menu">
                <div className="profile-dropdown-user">
                  <div className="profile-dropdown-avatar">{initials}</div>
                  <div className="profile-dropdown-details">
                    <strong>{displayName}</strong>
                    {displayEmail && <span>{displayEmail}</span>}
                  </div>
                </div>

                <div className="profile-dropdown-divider" />

                <NavLink
                  to={admin ? '/admin' : '/app/profile'}
                  className="profile-dropdown-link"
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <UserRound size={17} />
                  My profile
                </NavLink>

                <button
                  type="button"
                  className="profile-dropdown-logout"
                  role="menuitem"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  <LogOut size={17} />
                  {loggingOut ? 'Signing out...' : 'Sign out'}
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
