'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Radio, Trophy, User, ShieldCheck, LogOut, Activity, Box } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuthStore } from '@/store/useAuthStore';
import { useMatchStore } from '@/store/useMatchStore';
import { cn } from '@/lib/utils';

export function Navbar({ showLiveStatus = false }: { showLiveStatus?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, hydrated, clearSession } = useAuthStore();
  const { connection, lastSeq } = useMatchStore();

  useEffect(() => {
    if (!hydrated || !token) return;
    apiRequest('/api/auth/me', { token }).catch((err) => {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
      }
    });
  }, [hydrated, token, clearSession]);

  const navItems = [
    { href: '/dashboard', label: 'Live Match', icon: Activity },
    { href: '/showcase', label: '3D Tour', icon: Box },
    { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    ...(user ? [{ href: '/profile', label: 'Profile', icon: User }] : []),
    ...(user?.role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: ShieldCheck }] : []),
  ];

  const handleLogout = () => {
    clearSession();
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-500/15 bg-pitch-950/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-pitch-950 shadow-lg shadow-emerald-950/50 transition-transform group-hover:scale-105">
              <Radio className="h-5 w-5" />
            </span>
            <span className="font-display text-2xl font-extrabold tracking-wide text-white">
              KRIKBUZZ <span className="text-stadium-gold">LIVE</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || (item.href === '/dashboard' && pathname.startsWith('/match/'));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {showLiveStatus && (
            <div
              className={cn(
                'hidden sm:flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider',
                connection === 'live'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : connection === 'reconnecting' || connection === 'connecting'
                    ? 'border-amber-400/40 bg-amber-400/10 text-amber-200'
                    : 'border-red-500/40 bg-red-500/10 text-red-300'
              )}
              role="status"
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  connection === 'live'
                    ? 'bg-emerald-400 animate-live-ping'
                    : connection === 'offline'
                      ? 'bg-red-400'
                      : 'bg-amber-400 animate-pulse'
                )}
              />
              <span>{connection === 'live' ? `LIVE · #${lastSeq}` : connection}</span>
            </div>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-slate-200 hover:border-emerald-500/40 transition-colors"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{user.name}</span>
                {user.role === 'admin' && (
                  <span className="rounded bg-stadium-gold/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-stadium-gold">
                    Admin
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                aria-label="Log out"
                className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-400 hover:border-red-500/40 hover:text-red-300 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg border border-white/15 px-3.5 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/5 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-stadium-gold px-3.5 py-1.5 text-sm font-bold text-pitch-950 hover:bg-amber-300 transition-colors"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile bottom nav strip inside header */}
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-white/5 px-4 py-1.5 md:hidden">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium',
                active ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-400 hover:text-white'
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
