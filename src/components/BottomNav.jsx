'use client';

import React from 'react';
import {
  LayoutDashboard,
  Calendar,
  Apple,
  FolderHeart,
  User,
  Dumbbell,
  Play,
} from 'lucide-react';

export default function BottomNav({
  currentPage,
  setCurrentPage,
  user,
  activeWorkout,
  savedSession,
  onOpenAuth,
}) {
  // Max 5 primary destinations on mobile
  const navItems = user
    ? [
        { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
        { id: 'planner', label: 'Planner', icon: Calendar },
        { id: 'nutrition', label: 'Nutrition', icon: Apple },
        { id: 'library', label: 'Library', icon: FolderHeart },
        { id: 'profile', label: 'Progress', icon: User },
      ]
    : [
        { id: 'home', label: 'Home', icon: Dumbbell },
        { id: 'planner', label: 'Planner', icon: Calendar },
        { id: 'library', label: 'Library', icon: FolderHeart },
        { id: 'auth', label: 'Sign in', icon: User, isAuthTrigger: true },
      ];

  const hasActiveSession = !!(activeWorkout || savedSession);

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 pointer-events-none">
      {/* Slim Active Workout Resume Bar */}
      {hasActiveSession && currentPage !== 'tracker' && (
        <div className="px-3 mb-2 pointer-events-auto flex justify-center">
          <button
            type="button"
            onClick={() => setCurrentPage('tracker')}
            className="w-full max-w-md min-h-[44px] px-3.5 py-2 rounded-md bg-surface border border-accent/40 text-text-primary flex items-center justify-between transition-colors duration-150 hover:bg-surface-subtle cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
              <div className="text-left min-w-0">
                <span className="text-xs font-medium text-text-primary truncate block">
                  {activeWorkout?.name || savedSession?.workout?.name || 'Active workout'}
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-accent shrink-0">
              <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
              Resume
            </span>
          </button>
        </div>
      )}

      {/* Flat Bottom Navigation */}
      <nav
        aria-label="Primary"
        className="pointer-events-auto bg-surface border-t border-border pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 px-2"
      >
        <div className="max-w-md mx-auto flex items-center justify-around">
          {navItems.map((item) => {
            const IconComp = item.icon;
            const isActive = currentPage === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.isAuthTrigger) {
                    onOpenAuth();
                  } else {
                    setCurrentPage(item.id);
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center flex-1 min-h-[44px] py-1 px-2 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer ${
                  isActive
                    ? 'text-accent'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <IconComp className="w-5 h-5" strokeWidth={1.75} />
                <span className="text-[11px] font-medium leading-none mt-1">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
