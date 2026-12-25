import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Leaf,
  LayoutDashboard,
  NotebookPen,
  CalendarDays,
  TrendingUp,
  Settings2,
  RefreshCw,
  Sun,
  Moon,
  Bell,
  LogOut,
  Menu,
  User,
  Settings,
  ChevronDown
} from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuDivider
} from '@astryxdesign/core/DropdownMenu';
import { Badge } from '@astryxdesign/core/Badge';
import { Divider } from '@astryxdesign/core/Divider';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useNotification } from '../../contexts/NotificationContext';
import Avatar from '../Avatar';

const NAV = [
  { path: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { path: '/log', label: "Today's Log", icon: NotebookPen },
  { path: '/history', label: 'History', icon: CalendarDays },
  { path: '/trends', label: 'Trends', icon: TrendingUp },
  { path: '/habits', label: 'Habits', icon: Settings2 },
  { path: '/replacements', label: 'Replace', icon: RefreshCw }
];

export default function Header() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { hasPendingLog } = useNotification();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const showActiveStatus =
    Boolean(user) && user.preferences?.activeStatusEnabled !== false;

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left — Brand wordmark */}
          <Link
            to="/dashboard"
            className="flex shrink-0 items-center gap-2.5 text-[var(--color-text)] no-underline focus-visible:rounded-lg"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-brand-500)]/25 bg-[var(--color-brand-600)]/14 text-[var(--color-brand-400)]">
              <Leaf className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-semibold tracking-tight">
              LifeTracker
            </span>
          </Link>

          {/* Center — Desktop navigation (flex flow prevents overlap at 768px+) */}
          <nav
            className="hidden min-w-0 items-center gap-1 md:flex"
            aria-label="Main"
          >
            {NAV.map(({ path, label }) => {
              const active = pathname === path;
              return (
                <div key={path} className="relative flex items-center">
                  <Button
                    href={path}
                    label={label}
                    variant={active ? 'secondary' : 'ghost'}
                    size="sm"
                    aria-current={active ? 'page' : undefined}
                  />
                  {active && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-2.5 -bottom-[11px] h-0.5 rounded-full bg-[var(--color-brand-500)]"
                    />
                  )}
                </div>
              );
            })}
          </nav>

          {/* Right — Desktop utility cluster */}
          <div className="hidden shrink-0 items-center gap-1.5 md:flex">
            <div className="relative">
              <IconButton
                icon={<Bell className="h-4 w-4" />}
                label={hasPendingLog ? "Today's log is pending" : "Today's log"}
                tooltip={hasPendingLog ? "Today's log is pending" : "Today's log"}
                variant="ghost"
                size="sm"
                onClick={() => navigate('/log')}
              />
              {hasPendingLog && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--color-danger)] ring-2 ring-[var(--color-surface)]"
                />
              )}
            </div>

            <IconButton
              icon={theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              label="Toggle theme"
              tooltip={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
            />

            <Divider orientation="vertical" className="mx-1 h-5" />

            <DropdownMenu
              placement="below"
              alignment="end"
              menuWidth={224}
              header={
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-semibold text-[var(--color-text)]">
                    {user?.name || 'User'}
                  </p>
                  {user?.email ? (
                    <p className="truncate text-xs text-[var(--color-text-muted)]">
                      {user.email}
                    </p>
                  ) : null}
                </div>
              }
              renderTrigger={(triggerProps) => (
                <button
                  type="button"
                  {...triggerProps}
                  aria-label="Account menu"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)]/60 py-0.5 pl-0.5 pr-2 text-[var(--color-text-secondary)] transition hover:border-[var(--color-border-hover)] hover:text-[var(--color-text)] aria-expanded:border-[var(--color-brand-500)]/60"
                >
                  <Avatar
                    avatar={user?.avatar}
                    name={user?.name}
                    size={28}
                    isActive={showActiveStatus}
                  />
                  <ChevronDown className="h-3.5 w-3.5 opacity-75" />
                </button>
              )}
            >
              <DropdownMenuItem
                icon={<User className="h-4 w-4" />}
                label="Profile"
                href="/profile"
              />
              <DropdownMenuItem
                icon={<Settings className="h-4 w-4" />}
                label="Settings"
                href="/settings"
              />
              <DropdownMenuDivider />
              <DropdownMenuItem
                icon={<LogOut className="h-4 w-4" />}
                label="Log out"
                variant="destructive"
                onClick={handleLogout}
              />
            </DropdownMenu>
          </div>

          {/* Right — Mobile actions */}
          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            {hasPendingLog && (
              <div className="relative">
                <IconButton
                  icon={<Bell className="h-4 w-4" />}
                  label="Today's log is pending"
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/log')}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--color-danger)] ring-2 ring-[var(--color-surface)]"
                />
              </div>
            )}

            <IconButton
              icon={theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              label="Toggle theme"
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
            />

            <IconButton
              icon={<Menu className="h-4 w-4" />}
              label="Open menu"
              variant="secondary"
              size="sm"
              onClick={() => setMenuOpen(true)}
            />
          </div>
        </div>
      </header>

      {/* Mobile navigation Drawer (Astryx native <dialog> top-layer) */}
      <Drawer
        isOpen={menuOpen}
        onOpenChange={setMenuOpen}
        side="end"
        width={300}
        label="Navigation menu"
      >
        <div className="flex h-full flex-col">
          <DrawerHeader
            title="LifeTracker"
            subtitle={user?.name || 'Menu'}
            onOpenChange={setMenuOpen}
          />

          <Link
            to="/profile"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-left no-underline transition hover:bg-[var(--color-surface-2)]"
          >
            <Avatar
              avatar={user?.avatar}
              name={user?.name}
              size={36}
              isActive={showActiveStatus}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[var(--color-text)]">
                {user?.name || 'User'}
              </p>
              {user?.email ? (
                <p className="truncate text-xs text-[var(--color-text-muted)]">
                  {user.email}
                </p>
              ) : null}
            </div>
            <User className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" />
          </Link>

          <Divider className="my-2" />

          <nav className="flex flex-1 flex-col gap-1 py-1" aria-label="Mobile navigation">
            {NAV.map(({ path, label, icon: Icon }) => {
              const active = pathname === path;
              return (
                <Button
                  key={path}
                  href={path}
                  label={label}
                  icon={<Icon className="h-4 w-4" />}
                  variant={active ? 'secondary' : 'ghost'}
                  width="100%"
                  aria-current={active ? 'page' : undefined}
                  className="justify-start"
                />
              );
            })}

            <Button
              href="/settings"
              label="Settings"
              icon={<Settings className="h-4 w-4" />}
              variant={pathname === '/settings' ? 'secondary' : 'ghost'}
              width="100%"
              aria-current={pathname === '/settings' ? 'page' : undefined}
              className="justify-start"
            />

            {hasPendingLog && (
              <Button
                href="/log"
                label="Log pending"
                icon={<Bell className="h-4 w-4" />}
                endContent={<Badge variant="error" label="1" />}
                variant="ghost"
                width="100%"
                className="mt-1 justify-start"
              />
            )}
          </nav>

          <Divider className="my-2" />

          <div className="pt-1">
            <Button
              variant="destructive"
              width="100%"
              icon={<LogOut className="h-4 w-4" />}
              label="Log out"
              onClick={handleLogout}
            />
          </div>
        </div>
      </Drawer>
    </>
  );
}
