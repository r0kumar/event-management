import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  Compass,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Settings,
  Sparkles,
  Sun,
  LayoutDashboard,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import { Button } from './Button.jsx';

/**
 * Shared brand header lockup matching Materio's sidebar & auth bar identity.
 */
function BrandMark({ to = '/' }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-text"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-nav-active text-sm font-bold text-white shadow-primary">
        <Sparkles className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="tracking-[0.02em]">EVENTHUB</span>
    </Link>
  );
}

/**
 * Shared sidebar navigation links rendered in both the desktop rail and mobile drawer.
 */
function SidebarNavContent({ onNavigate }) {
  const { pathname } = useLocation();
  const isDashboard = pathname === '/dashboard';
  const isCreateEvent = pathname === '/events/new';
  const isExplore = pathname === '/explore';
  const isProfile = pathname === '/profile';
  const isEvents =
    pathname === '/events' ||
    (pathname.startsWith('/events/') && !isCreateEvent);

  const linkClass = (active) =>
    `mr-4 flex items-center gap-3 rounded-r-full py-2.5 pl-6 pr-4 text-body font-medium transition-all ${
      active
        ? 'bg-nav-active text-white shadow-nav-active'
        : 'text-text-muted hover:bg-surface-hover hover:text-text'
    }`;

  return (
    <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto py-3">
      <div className="px-6 pb-2 pt-2 text-caption font-medium uppercase tracking-[0.06em] text-text-muted/80">
        Overview
      </div>
      <NavLink
        to="/dashboard"
        onClick={onNavigate}
        className={linkClass(isDashboard)}
      >
        <LayoutDashboard className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        <span>Dashboard</span>
      </NavLink>

      <div className="px-6 pb-2 pt-6 text-caption font-medium uppercase tracking-[0.06em] text-text-muted/80">
        Events &amp; Forms
      </div>
      <div className="space-y-1">
        <NavLink
          to="/events"
          onClick={onNavigate}
          className={linkClass(isEvents)}
        >
          <CalendarDays className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span>My Events</span>
        </NavLink>
        <NavLink
          to="/events/new"
          onClick={onNavigate}
          className={linkClass(isCreateEvent)}
        >
          <PlusCircle className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span>Create Event</span>
        </NavLink>
        <NavLink
          to="/explore"
          onClick={onNavigate}
          className={linkClass(isExplore)}
        >
          <Compass className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          <span>Explore Public</span>
        </NavLink>
      </div>

      <div className="px-6 pb-2 pt-6 text-caption font-medium uppercase tracking-[0.06em] text-text-muted/80">
        Account
      </div>
      <NavLink
        to="/profile"
        onClick={onNavigate}
        className={linkClass(isProfile)}
      >
        <Settings className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        <span>Org Settings</span>
      </NavLink>
    </nav>
  );
}

/**
 * Fixed desktop Materio left sidebar displayed for authenticated organizers.
 */
export function Sidebar() {
  const { organization } = useAuth();
  if (!organization) return null;

  return (
    <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-border bg-surface lg:flex">
      <div className="flex h-16 items-center px-6">
        <BrandMark to="/dashboard" />
      </div>

      <SidebarNavContent />

      <div className="border-t border-border p-4">
        <Link
          to="/profile"
          className="flex items-center gap-3 rounded-lg bg-surface-hover px-3 py-2.5 transition-colors hover:bg-primary-soft"
        >
          <div className="relative shrink-0">
            {organization.logoUrl ? (
              <img
                src={organization.logoUrl}
                alt={organization.name}
                className="h-9 w-9 rounded-full border border-border object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                {organization.name?.charAt(0)?.toUpperCase() || 'O'}
              </span>
            )}
            <span
              aria-hidden="true"
              className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-success ring-2 ring-surface"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-body font-medium text-text">
              {organization.name}
            </p>
            <p className="truncate text-caption text-text-muted">
              {organization.email}
            </p>
          </div>
        </Link>
      </div>
    </aside>
  );
}

/**
 * Sticky top utility bar (+ mobile navigation drawer & theme toggle) adapting
 * cleanly across 375px, 768px, and 1280px.
 */
export function Navbar() {
  const { organization, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  async function handleLogout() {
    try {
      setLoggingOut(true);
      await logout();
      setMenuOpen(false);
      toast.success('Signed out');
      navigate('/login');
    } catch {
      toast.error('Failed to sign out');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left slot: Mobile hamburger (when signed in) + mobile/auth brand */}
          <div className="flex items-center gap-3">
            {organization ? (
              <>
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-expanded={menuOpen}
                  aria-label="Open navigation menu"
                  className="inline-flex items-center justify-center rounded-md p-2 text-text-muted transition-colors hover:bg-surface-hover hover:text-text lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
                <div className="lg:hidden">
                  <BrandMark to="/dashboard" />
                </div>
                <span className="hidden text-body text-text-muted lg:inline-block">
                  Organizer Workspace
                </span>
              </>
            ) : (
              <BrandMark to="/login" />
            )}
          </div>

          {/* Right slot: Theme toggle + auth actions / org profile pill */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              title={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-hover hover:text-text focus:outline-none focus:ring-2 focus:ring-primary-soft"
            >
              {theme === 'dark' ? (
                <Sun className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>

            {organization ? (
              <>
                <Link
                  to="/profile"
                  className="hidden items-center gap-2.5 rounded-pill border border-border bg-surface py-1 pl-1.5 pr-3 shadow-card transition-colors hover:border-primary/40 sm:flex"
                >
                  <div className="relative shrink-0">
                    {organization.logoUrl ? (
                      <img
                        src={organization.logoUrl}
                        alt={organization.name}
                        className="h-7 w-7 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-caption font-semibold text-primary">
                        {organization.name?.charAt(0)?.toUpperCase() || 'O'}
                      </span>
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-success ring-2 ring-surface"
                    />
                  </div>
                  <span className="max-w-[150px] truncate text-caption font-medium text-text">
                    {organization.name}
                  </span>
                </Link>

                <Button
                  variant="secondary"
                  size="sm"
                  loading={loggingOut}
                  onClick={handleLogout}
                  aria-label="Logout"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Logout</span>
                </Button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/explore">
                  <Button variant="ghost" size="sm">
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Explore Events</span>
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button variant="primary" size="sm">
                    Sign Up
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile slide-over drawer (only for authenticated organizers on < lg) */}
      {organization && menuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-backdrop backdrop-blur-sm"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface shadow-popover">
            <div className="flex h-16 items-center justify-between border-b border-border px-5">
              <BrandMark to="/dashboard" />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <SidebarNavContent onNavigate={() => setMenuOpen(false)} />

            <div className="space-y-3 border-t border-border p-4">
              <div className="flex items-center gap-3 rounded-lg bg-surface-hover px-3 py-2.5">
                <div className="relative shrink-0">
                  {organization.logoUrl ? (
                    <img
                      src={organization.logoUrl}
                      alt={organization.name}
                      className="h-8 w-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-caption font-semibold text-primary">
                      {organization.name?.charAt(0)?.toUpperCase() || 'O'}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-success ring-2 ring-surface"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-body font-medium text-text">
                    {organization.name}
                  </p>
                  <p className="truncate text-caption text-text-muted">
                    {organization.email}
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={loggingOut}
                onClick={handleLogout}
                className="w-full"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Logout</span>
              </Button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
