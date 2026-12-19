'use client';

import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { Button, Input, Tabs } from '@/components/ui';

export default function AuthModal({ isOpen, onClose, onAuthSuccess, showToast }) {
  const [activeTab, setActiveTab] = useState('login');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const endpoint = activeTab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = activeTab === 'login' ? { email, password } : { name, email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      showToast(
        activeTab === 'login' ? `Signed in as ${data.name}.` : 'Account created.',
        'success'
      );

      onAuthSuccess(data);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = '/api/auth/google';
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 cursor-pointer" onClick={onClose} />

      <div className="relative w-full max-w-md rounded-lg border border-border bg-surface p-5 text-text-primary z-10 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-text-primary">
            {activeTab === 'login' ? 'Sign in' : 'Create account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-text-muted hover:bg-surface-subtle hover:text-text-primary cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <Tabs
          value={activeTab}
          onChange={setActiveTab}
          className="w-full grid grid-cols-2"
          items={[
            { value: 'login', label: 'Sign in' },
            { value: 'register', label: 'Register' },
          ]}
        />

        <form onSubmit={handleSubmit} className="space-y-3">
          {activeTab === 'register' && (
            <Input
              id="auth-name"
              label="Full name"
              type="text"
              required
              placeholder="Jane Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}

          <Input
            id="auth-email"
            label="Email"
            type="email"
            required
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            id="auth-password"
            label="Password"
            type="password"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button type="submit" variant="primary" size="lg" disabled={loading} className="w-full">
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : activeTab === 'login' ? (
              'Sign in'
            ) : (
              'Create account'
            )}
          </Button>
        </form>

        <div className="flex items-center gap-3">
          <span className="h-px flex-grow bg-border" />
          <span className="text-[11px] text-text-muted">or</span>
          <span className="h-px flex-grow bg-border" />
        </div>

        <Button variant="secondary" size="lg" onClick={handleGoogleLogin} className="w-full">
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#EA4335"
              d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114A5.53 5.53 0 0 1 8.4 13a5.53 5.53 0 0 1 5.59-5.518c1.378 0 2.635.494 3.61 1.414l3.223-3.223C18.847 3.79 16.584 3 14 3 8.477 3 4 7.477 4 13s4.477 10 10 10c5.52 0 10-4.48 10-10 0-.69-.06-1.354-.18-1.996h-11.58Z"
            />
          </svg>
          Continue with Google
        </Button>
      </div>
    </div>
  );
}
