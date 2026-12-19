'use client';

import React from 'react';
import { useGamification } from '@/context/GamificationContext';
import { ProgressBar } from '@/components/ui';

export default function SidebarProfile({ user, sidebarCollapsed }) {
  if (!user || sidebarCollapsed) return null;

  const { gamification, levelProgress } = useGamification();

  const level = gamification?.level || 1;
  const streak = gamification?.streak || 0;
  const longestStreak = gamification?.longestStreak || 0;
  const progressPercent = levelProgress?.progressPercent || 0;
  const xpInCurrentLevel = levelProgress?.xpInCurrentLevel || 0;
  const xpNeededForNext = levelProgress?.xpNeededForNext || 100;

  return (
    <div className="pt-3 border-t border-border space-y-2.5 px-2">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className="font-medium text-text-primary">Level {level}</span>
        <span className="text-text-muted">
          {xpInCurrentLevel.toLocaleString()} / {xpNeededForNext.toLocaleString()} XP
        </span>
      </div>
      <ProgressBar value={progressPercent} max={100} tone="accent" />
      <div className="flex items-center justify-between text-xs text-text-muted tabular-nums">
        <span>Streak: {streak}d</span>
        <span>Best: {longestStreak}d</span>
      </div>
    </div>
  );
}
