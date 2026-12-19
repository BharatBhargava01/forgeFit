import React, { useState } from 'react';
import { Menu, X, Dumbbell, ChevronDown, LogOut, RefreshCw, User } from 'lucide-react';
import { Button } from '@/components/ui';

export default function Navbar({ currentPage, onNavigate, user, onSignInClick, onSignOutClick, onSyncClick }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const navLinks = user
    ? [
        { id: 'home', label: 'Home' },
        { id: 'planner', label: 'Planner' },
        { id: 'library', label: 'Library' },
        { id: 'create', label: 'Exercises' },
      ]
    : [
        { id: 'home', label: 'Home' },
        { id: 'planner', label: 'Planner' },
        { id: 'library', label: 'Library' },
      ];

  const handleLinkClick = (pageId) => {
    onNavigate(pageId);
    setMobileMenuOpen(false);
  };

  return (
    <nav className="sticky top-0 z-50 w-full bg-surface border-b border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <div
            className="flex items-center gap-2 cursor-pointer"
            onClick={() => handleLinkClick('home')}
          >
            <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center text-accent-foreground">
              <Dumbbell className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <span className="font-semibold text-sm tracking-tight text-text-primary">
              ForgeFit
            </span>
          </div>

          {/* Desktop Nav Links & User Section */}
          <div className="hidden md:flex items-center gap-3">
            <div className="flex items-center gap-1">
              {navLinks.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleLinkClick(link.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    currentPage === link.id
                      ? 'text-accent bg-accent-subtle'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface-subtle'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </div>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-border hover:bg-surface-subtle transition-colors text-xs font-medium text-text-primary cursor-pointer"
                >
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      className="w-5 h-5 rounded-full border border-border"
                      onError={(e) => {
                        e.target.src = '';
                      }}
                    />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-accent-subtle border border-accent/30 flex items-center justify-center text-accent text-[11px] font-semibold">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span>{user.name.split(' ')[0]}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-text-muted transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}
                    strokeWidth={1.75}
                  />
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-1.5 w-52 rounded-lg border border-border bg-surface p-1 z-50 text-text-primary">
                      <div className="px-2.5 py-2 border-b border-border mb-1">
                        <p className="text-xs font-semibold text-text-primary truncate">{user.name}</p>
                        <p className="text-[11px] text-text-muted truncate">{user.email}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          handleLinkClick('profile');
                          setUserMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors flex items-center gap-2 cursor-pointer text-left"
                      >
                        <User className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Profile
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSyncClick();
                          setUserMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors flex items-center gap-2 cursor-pointer text-left"
                      >
                        <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Sync data
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSignOutClick();
                          setUserMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-md text-xs font-medium text-danger hover:bg-danger-subtle transition-colors flex items-center gap-2 cursor-pointer text-left"
                      >
                        <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Button variant="primary" size="sm" onClick={onSignInClick}>
                Sign in
              </Button>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" strokeWidth={1.75} /> : <Menu className="w-5 h-5" strokeWidth={1.75} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-border bg-surface">
          <div className="px-3 pt-2 pb-4 space-y-1">
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => handleLinkClick(link.id)}
                className={`block w-full text-left px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  currentPage === link.id
                    ? 'text-accent bg-accent-subtle'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-subtle'
                }`}
              >
                {link.label}
              </button>
            ))}

            <div className="border-t border-border pt-3 mt-2 space-y-2">
              {user ? (
                <>
                  <div className="flex items-center gap-2.5 px-2 py-1">
                    <div className="w-7 h-7 rounded-full bg-accent-subtle border border-accent/30 flex items-center justify-center text-accent font-semibold text-xs">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-text-primary">{user.name}</p>
                      <p className="text-[11px] text-text-muted">{user.email}</p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="md"
                    className="w-full"
                    onClick={() => handleLinkClick('profile')}
                  >
                    Profile
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    className="w-full"
                    onClick={() => {
                      onSyncClick();
                      setMobileMenuOpen(false);
                    }}
                  >
                    Sync data
                  </Button>
                  <Button
                    variant="danger"
                    size="md"
                    className="w-full"
                    onClick={() => {
                      onSignOutClick();
                      setMobileMenuOpen(false);
                    }}
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  className="w-full"
                  onClick={() => {
                    onSignInClick();
                    setMobileMenuOpen(false);
                  }}
                >
                  Sign in
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
