import { Briefcase, LayoutDashboard, LogOut, Moon, Settings, Sun } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import Button from '@/components/ui/Button.jsx';
import { useAuth } from '@/context/auth.js';
import { useTheme } from '@/hooks/useTheme.js';

const LINKS = [
  { to: '/dashboard', text: 'Dashboard', Icon: LayoutDashboard },
  { to: '/applications', text: 'Applications', Icon: Briefcase },
  { to: '/settings', text: 'Settings', Icon: Settings },
];

export default function AppShell() {
  const { user, signOut } = useAuth();
  const { dark, toggle } = useTheme();

  return (
    <div className="flex h-dvh flex-col gap-0 sm:gap-2 sm:p-2 lg:flex-row">
      <aside className="flex shrink-0 items-center gap-2 border-border bg-card p-2 sm:rounded-xl sm:border lg:w-60 lg:flex-col lg:items-stretch lg:p-3">
        <p className="hidden px-2 py-1 text-[15px] font-semibold lg:block">ApplyTrail</p>
        <nav aria-label="Main" className="flex gap-1 lg:flex-col">
          {LINKS.map(({ to, text, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex h-10 items-center gap-2 rounded-lg px-2 ${isActive ? 'bg-muted font-medium' : 'hover:bg-muted'}`
              }
            >
              <Icon size={20} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{text}</span>
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:mt-auto lg:ml-0">
          <span className="hidden min-w-0 flex-1 truncate px-2 lg:block">{user.name}</span>
          <Button
            variant="ghost"
            onClick={toggle}
            aria-label={dark ? 'Use light theme' : 'Use dark theme'}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </Button>
          <Button variant="ghost" onClick={signOut} aria-label="Sign out">
            <LogOut size={18} />
          </Button>
        </div>
      </aside>
      <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-1">
        <Outlet />
      </main>
    </div>
  );
}
