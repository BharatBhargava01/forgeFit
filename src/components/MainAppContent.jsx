'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Flame, Calendar, Dumbbell, Sparkles, ChevronRight, ChevronLeft, Award, Clock, LayoutDashboard, Apple, FolderHeart, User, Menu, X, Bell, Search, LogOut, RefreshCw, ChevronDown, Zap } from 'lucide-react';
import Navbar from '@/components/Navbar';
import PlannerTab from '@/components/PlannerTab';
import LibraryTab from '@/components/LibraryTab';
import CreateTab from '@/components/CreateTab';
import TrackerTab from '@/components/TrackerTab';
import DashboardTab from '@/components/DashboardTab';
import NutritionTab from '@/components/NutritionTab';
import AiChatPopup from '@/components/AiChatPopup';
import AuthModal from '@/components/AuthModal';
import ProfileTab from '@/components/ProfileTab';
import ProfileSetupModal from '@/components/ProfileSetupModal';
import { setCustomExercisesCache } from '@/lib/data';
import { getCustomExercises, syncOfflineData } from '@/lib/storage';
import { useGamification } from '@/context/GamificationContext';
import SidebarProfile from '@/components/SidebarProfile';
import BottomNav from '@/components/BottomNav';
import ExitWorkoutModal from '@/components/ExitWorkoutModal';

export default function MainAppContent({ user, setUser, currentPage, setCurrentPage, activeWorkout, setActiveWorkout, themeSetting, setThemeSetting, systemTheme }) {
  const { gamification } = useGamification();
  
  const [motivationEnabled, setMotivationEnabled] = useState(false);
  const [motivationHours, setMotivationHours] = useState([8, 12, 15, 18, 21]);
  const [mealRemindersEnabled, setMealRemindersEnabled] = useState(false);
  
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [currentFilter, setCurrentFilter] = useState('Today');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear());

  const getCalendarGrid = (month, year) => {
    const firstDay = new Date(year, month, 1);
    const startDay = firstDay.getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    
    const grid = [];
    for (let i = 0; i < startDay; i++) {
      grid.push(null);
    }
    for (let day = 1; day <= totalDays; day++) {
      grid.push(new Date(year, month, day));
    }
    return grid;
  };
  
  const [savedSession, setSavedSession] = useState(null);
  
  const [prefilledWorkout, setPrefilledWorkout] = useState(null);
  const [prefilledRoutine, setPrefilledRoutine] = useState(null);
  const [prefilledMuscles, setPrefilledMuscles] = useState(null);
  const [plannerTab, setPlannerTab] = useState('workout');

  const [toasts, setToasts] = useState([]);

  const needsProfileSetup = !!(user && (!user.profile || !user.profile.age || !user.profile.weight || !user.profile.height));

  useEffect(() => {
    if (needsProfileSetup) {
      setWizardOpen(true);
    } else {
      setWizardOpen(false);
    }
  }, [user]);

  useEffect(() => {
    const publicPages = ['home', 'planner', 'library'];
    if (!user && !publicPages.includes(currentPage)) {
      setCurrentPage('home');
    }
  }, [user, currentPage]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [exitWorkoutModalOpen, setExitWorkoutModalOpen] = useState(false);

  const isNavigatingViaPopStateRef = React.useRef(false);
  const lastBackTapTimeRef = React.useRef(0);

  const showToast = (message, type = 'success') => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3000);
  };

  // Load user session and check URL params
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const cachedUser = localStorage.getItem('wg_user');
      if (cachedUser) {
        try {
          setUser(JSON.parse(cachedUser));
          setCurrentPage('dashboard');
        } catch (e) {
          localStorage.removeItem('wg_user');
        }
      }

      const savedTheme = localStorage.getItem('wg_theme_setting');
      if (savedTheme) {
        setThemeSetting(savedTheme);
      }
    }

    async function checkSession() {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setUser(data);
          localStorage.setItem('wg_user', JSON.stringify(data));
        } else if (res.status === 401) {
          setUser(null);
          localStorage.removeItem('wg_user');
        }
      } catch (err) {
        console.warn('Session check failed:', err);
        const cachedUser = localStorage.getItem('wg_user');
        if (cachedUser) {
          try {
            setUser(JSON.parse(cachedUser));
          } catch (e) {
            localStorage.removeItem('wg_user');
          }
        }
      }
    }
    
    checkSession();

    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.has('login_success')) {
        showToast('Successfully signed in! 🚀', 'success');
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
        clearUserCaches();
        checkSession();
      } else if (urlParams.has('error')) {
        const errType = urlParams.get('error');
        if (errType === 'google_not_configured') {
          showToast('Google login is not configured in .env. Please check credentials.', 'error');
        } else {
          showToast('Authentication failed. Please try again.', 'error');
        }
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
      }
    }
  }, []);

  useEffect(() => {
    if (authModalOpen || wizardOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [authModalOpen, wizardOpen]);

  // Push state to browser history when currentPage or activeWorkout changes for PWA back gesture/button support
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isNavigatingViaPopStateRef.current) {
      isNavigatingViaPopStateRef.current = false;
      return;
    }

    const state = window.history.state;
    if (!state || state.page !== currentPage || state.hasWorkout !== !!activeWorkout) {
      window.history.pushState(
        { page: currentPage, hasWorkout: !!activeWorkout, time: Date.now() },
        '',
        window.location.pathname + '#' + currentPage
      );
    }
  }, [currentPage, activeWorkout]);

  // Intercept PWA mobile back arrow gesture/button via popstate
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = (event) => {
      // 1. If Exit Workout confirmation modal is open, close modal and stay on tracker
      if (exitWorkoutModalOpen) {
        window.history.pushState({ page: 'tracker', hasWorkout: true }, '', window.location.pathname + '#tracker');
        setTimeout(() => setExitWorkoutModalOpen(false), 0);
        return;
      }

      // 2. Active Workout Interception: If user is actively working out
      if (activeWorkout) {
        // Prevent instant tab loss, push state back to keep session intact
        window.history.pushState({ page: currentPage, hasWorkout: true }, '', window.location.pathname + '#' + currentPage);
        setTimeout(() => setExitWorkoutModalOpen(true), 0);
        return;
      }

      // 3. Close open Auth/Wizard modal if active
      if (authModalOpen) {
        setTimeout(() => setAuthModalOpen(false), 0);
        return;
      }
      if (wizardOpen) {
        setTimeout(() => setWizardOpen(false), 0);
        return;
      }

      // 4. Double-tap back exit protection on root screen
      const rootPage = user ? 'dashboard' : 'home';
      const isAtRoot = currentPage === rootPage;

      if (isAtRoot) {
        const now = Date.now();
        if (now - lastBackTapTimeRef.current < 2000) {
          // Double back tap within 2 seconds: Allow PWA exit
          return;
        } else {
          lastBackTapTimeRef.current = now;
          window.history.pushState({ page: rootPage, hasWorkout: false }, '', window.location.pathname + '#' + rootPage);
          setTimeout(() => showToast('Press back again to exit ForgeFit 🏋️‍♂️', 'info'), 0);
          return;
        }
      }

      // 5. Standard Tab Back Navigation (deferred to avoid updating MainPage while Next.js Router renders)
      const targetPage = event.state?.page || rootPage;
      isNavigatingViaPopStateRef.current = true;
      setTimeout(() => setCurrentPage(targetPage), 0);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeWorkout, currentPage, exitWorkoutModalOpen, authModalOpen, wizardOpen, user]);

  const clearUserCaches = () => {
    localStorage.removeItem('wg_workouts_cache');
    localStorage.removeItem('wg_routines_cache');
    localStorage.removeItem('wg_custom_exercises_cache');
    localStorage.removeItem('wg_workout_logs_cache');
    localStorage.removeItem('wg_deleted_workouts');
    localStorage.removeItem('wg_deleted_routines');
    localStorage.removeItem('wg_deleted_exercises');
    localStorage.removeItem('wg_deleted_logs');
  };

  const handleSignOut = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        setUser(null);
        localStorage.removeItem('wg_user');
        clearUserCaches();
        setCurrentPage('home');
        showToast('Signed out successfully. Using offline local storage. 👋', 'info');
      } else {
        showToast('Failed to sign out. Please try again.', 'error');
      }
    } catch (err) {
      showToast('Error signing out', 'error');
    }
  };

  const handleSyncData = async () => {
    if (!user) {
      showToast('Please sign in to sync your data to the cloud.', 'error');
      return;
    }
    showToast('Syncing your local data to the database...', 'info');
    try {
      const didSync = await syncOfflineData();
      if (didSync) {
        showToast('Offline data synced with database successfully! 🔌', 'success');
        refreshCustomExercises();
      } else {
        showToast('All local data is already up to date with the server.', 'info');
      }
    } catch (err) {
      showToast('Failed to sync offline data. Try again later.', 'error');
    }
  };

  const syncSettingsToCache = async (enabled, hours) => {
    if (typeof window === 'undefined' || !('caches' in window)) return;
    try {
      const cache = await caches.open('forgefit-settings-cache');
      await cache.put(
        new Request('/offline-settings.json'),
        new Response(JSON.stringify({ enabled, hours }))
      );
    } catch (e) {
      console.warn('[Cache Sync] Failed to cache settings:', e);
    }
  };

  const checkDailyMotivation = async () => {
    if (typeof window === 'undefined') return;
    
    const optedIn = localStorage.getItem('wg_motivation_enabled') === 'true';
    if (!optedIn) return;

    let hours = [8, 12, 15, 18, 21];
    const savedHours = localStorage.getItem('wg_motivation_hours');
    if (savedHours) {
      try {
        hours = JSON.parse(savedHours);
      } catch (e) { /* fallback */ }
    }

    const todayStr = new Date().toDateString();
    const currentHour = new Date().getHours();

    const lastDate = localStorage.getItem('wg_last_motivation_date');
    const lastHourKey = localStorage.getItem('wg_last_motivation_hour_key');
    const currentHourKey = `${todayStr}:${currentHour}`;

    const passedHours = hours.filter(h => h <= currentHour);
    if (passedHours.length === 0) return;

    const targetHour = Math.max(...passedHours);
    const targetKey = `${todayStr}:${targetHour}`;

    let alreadyNotified = false;
    if ('caches' in window) {
      try {
        const cache = await caches.open('forgefit-settings-cache');
        const lastKeyResponse = await cache.match('/last-notification-hour.json');
        if (lastKeyResponse) {
          const lastKeyData = await lastKeyResponse.json();
          if (lastKeyData.key === targetKey) {
            alreadyNotified = true;
          }
        }
      } catch (e) {
        console.warn('Failed to check notification cache:', e);
      }
    }

    if (alreadyNotified) return;

    let shouldNotify = false;

    if (hours.includes(currentHour) && lastHourKey !== currentHourKey) {
      shouldNotify = true;
    }
    else if (lastDate !== todayStr) {
      shouldNotify = true;
    }

    if (shouldNotify) {
      const quotes = [
        "No pain, no gain. Shut up and train! ⚡",
        "The only bad workout is the one that didn't happen. 🏋️‍♂️",
        "Your body can stand almost anything. Convince your mind! 🧠",
        "Success isn't always about greatness. It's about consistency. 🎯",
        "Dream extreme. Train insane. Obtain the gain. 💪",
        "You don't have to be extreme, just consistent. 🔥",
        "Action is the foundational key to all success. 🚀",
        "Energy flows where attention goes. Focus on your strength! 🌟",
        "Don't limit your challenges. Challenge your limits. 🏔️",
        "Strength comes from an indomitable will! 🦁",
        "What hurts today makes you stronger tomorrow. 🌅",
        "Remember why you started. Push harder today! ⚡",
        "Your future self will thank you for the work you put in today. 🏆"
      ];
      const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];

      showToast(randomQuote, 'info');

      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification("ForgeFit Motivation ⚡", {
            body: randomQuote,
            icon: '/icon-192.png'
          });
        } catch (e) {
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then(registration => {
              registration.showNotification("ForgeFit Motivation ⚡", {
                body: randomQuote,
                icon: '/icon-192.png'
              });
            });
          }
        }
      }

      localStorage.setItem('wg_last_motivation_date', todayStr);
      localStorage.setItem('wg_last_motivation_hour_key', currentHourKey);

      if ('caches' in window) {
        try {
          const cache = await caches.open('forgefit-settings-cache');
          await cache.put(
            new Request('/last-notification-hour.json'),
            new Response(JSON.stringify({ key: targetKey }))
          );
        } catch (e) {
          console.warn('Failed to save notification cache:', e);
        }
      }
    }
  };

  const handleToggleHour = (hour) => {
    setMotivationHours(prev => {
      let updated;
      if (prev.includes(hour)) {
        if (prev.length <= 1) {
          showToast('Please keep at least one notification hour selected.', 'error');
          return prev;
        }
        updated = prev.filter(h => h !== hour);
      } else {
        updated = [...prev, hour].sort((a, b) => a - b);
      }
      localStorage.setItem('wg_motivation_hours', JSON.stringify(updated));
      syncSettingsToCache(motivationEnabled, updated);
      return updated;
    });
  };

  const handleToggleMealReminders = async () => {
    if (typeof window === 'undefined') return;

    if (!('Notification' in window)) {
      showToast('System notifications are not supported in this browser.', 'error');
      return;
    }

    if (mealRemindersEnabled) {
      localStorage.setItem('wg_meal_reminders_enabled', 'false');
      setMealRemindersEnabled(false);
      showToast('Meal logging reminders disabled.', 'info');
    } else {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        localStorage.setItem('wg_meal_reminders_enabled', 'true');
        setMealRemindersEnabled(true);
        showToast('Meal logging reminders enabled! 🥗', 'success');
      } else {
        showToast('Notification permission was denied. Enable it in your settings.', 'error');
      }
    }
  };

  const handleDeleteAccount = async () => {
    try {
      const res = await fetch('/api/auth/me', { method: 'DELETE' });
      if (res.ok) {
        setUser(null);
        localStorage.removeItem('wg_user');
        clearUserCaches();
        showToast('Account permanently deleted. We hope to see you again! 👋', 'info');
      } else {
        showToast('Failed to delete account. Please try again.', 'error');
      }
    } catch (err) {
      showToast('Error deleting account', 'error');
    }
  };



  const resolvedTheme = useMemo(() => {
    return themeSetting === 'system' ? systemTheme : themeSetting;
  }, [themeSetting, systemTheme]);

  const handleChangeTheme = (val) => {
    setThemeSetting(val);
    localStorage.setItem('wg_theme_setting', val);
    showToast(`Theme updated to: ${val === 'system' ? 'System Preference' : val === 'dark' ? 'Dark Mode' : 'Light Mode'} 🎨`, 'success');
  };

  const handleToggleMotivation = async () => {
    if (typeof window === 'undefined') return;

    if (!('Notification' in window)) {
      showToast('System notifications are not supported in this browser.', 'error');
      return;
    }

    if (motivationEnabled) {
      localStorage.setItem('wg_motivation_enabled', 'false');
      setMotivationEnabled(false);
      showToast('Daily motivational reminders disabled.', 'info');
      await syncSettingsToCache(false, motivationHours);
    } else {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        localStorage.setItem('wg_motivation_enabled', 'true');
        setMotivationEnabled(true);
        showToast('Daily notifications enabled! 🔔', 'success');
        await syncSettingsToCache(true, motivationHours);
        
        try {
          new Notification("ForgeFit Motivation ⚡", {
            body: "Welcome to ForgeFit Daily Reminders! Let's crush your goals today! 🏋️‍♂️",
            icon: '/icon-192.png'
          });
        } catch (e) {
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then(reg => {
              reg.showNotification("ForgeFit Motivation ⚡", {
                body: "Welcome to ForgeFit Daily Reminders! Let's crush your goals today! 🏋️‍♂️",
                icon: '/icon-192.png'
              });
            });
          }
        }

        setTimeout(() => {
          checkDailyMotivation();
        }, 1500);
      } else {
        showToast('Notification permission was denied. Enable it in your settings.', 'error');
      }
    }
  };

  const refreshCustomExercises = async () => {
    try {
      const data = await getCustomExercises();
      setCustomExercisesCache(data);
    } catch { /* silent */ }
  };

  // On Mount: Load custom exercises, set up offline sync listener, register Service Worker
  useEffect(() => {
    refreshCustomExercises();

    if (typeof window !== 'undefined') {
      const isEnabled = localStorage.getItem('wg_motivation_enabled') === 'true';
      setMotivationEnabled(isEnabled);

      const mealsEnabled = localStorage.getItem('wg_meal_reminders_enabled') === 'true';
      setMealRemindersEnabled(mealsEnabled);

      let activeHours = [8, 12, 15, 18, 21];
      const savedHours = localStorage.getItem('wg_motivation_hours');
      if (savedHours) {
        try {
          activeHours = JSON.parse(savedHours);
          setMotivationHours(activeHours);
        } catch (e) { /* fallback */ }
      }

      syncSettingsToCache(isEnabled, activeHours);

      if (isEnabled) {
        setTimeout(() => {
          checkDailyMotivation();
        }, 2000);
      }
    }

    // Register Service Worker for PWA offline capabilities
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', event => {
        if (event.data && event.data.type === 'VERSION_UPDATE') {
          const lastReloadedVersion = localStorage.getItem('wg_last_reloaded_version');
          if (lastReloadedVersion !== event.data.version) {
            localStorage.setItem('wg_last_reloaded_version', event.data.version);
            showToast('App successfully updated to the latest version! 🚀', 'info');
            setTimeout(() => {
              window.location.reload();
            }, 1500);
          }
        }
      });

      navigator.serviceWorker.register('/sw.js')
        .then(reg => {
          console.log('[Service Worker] Registered with scope:', reg.scope);
          reg.update();

          if ('periodicSync' in reg) {
            reg.periodicSync.register('motivation-check', {
              minInterval: 60 * 60 * 1000,
            }).then(() => {
              console.log('[Periodic Sync] Registered motivation-check successfully');
            }).catch(err => {
              console.log('[Periodic Sync] Background sync registration deferred:', err.message);
            });
          }
        })
        .catch(err => console.error('[Service Worker] Registration failed:', err));
    }

    const handleSync = async () => {
      if (navigator.onLine) {
        try {
          const didSync = await syncOfflineData();
          if (didSync) {
            showToast('Synced offline data with server database! 🔌', 'success');
            refreshCustomExercises();
          }
        } catch (err) {
          console.error('[Offline Sync Error]', err);
        }
      }
    };

    window.addEventListener('online', handleSync);
    if (navigator.onLine) {
      handleSync();
    }

    const interval = setInterval(() => {
      if (localStorage.getItem('wg_motivation_enabled') === 'true') {
        checkDailyMotivation();
      }
    }, 300000);

    return () => {
      window.removeEventListener('online', handleSync);
      clearInterval(interval);
    };
  }, []);

  // Redirect guest if they try to access restricted pages, and send signed-in users to dashboard
  useEffect(() => {
    if (!user && ['dashboard', 'profile', 'tracker', 'create'].includes(currentPage)) {
      setCurrentPage('home');
    }
    if (user && currentPage === 'home') {
      setCurrentPage('dashboard');
    }
  }, [user, currentPage]);

  // Check saved session in localStorage
  const checkSavedSession = () => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('wg_active_session');
      if (saved) {
        try {
          setSavedSession(JSON.parse(saved));
        } catch (e) {
          localStorage.removeItem('wg_active_session');
          setSavedSession(null);
        }
      } else {
        setSavedSession(null);
      }
    }
  };

  // Check for saved session on navigation or state change
  useEffect(() => {
    checkSavedSession();
  }, [currentPage, activeWorkout]);

  // Handle active workout tracking redirection
  const handleStartWorkout = (workoutTemplate) => {
    if (!user) {
      showToast('Please sign in to track your workouts! 🏋️‍♂️', 'info');
      setAuthModalOpen(true);
      return;
    }
    localStorage.removeItem('wg_active_session');
    setSavedSession(null);

    setActiveWorkout(workoutTemplate);
    setCurrentPage('tracker');
    showToast('Workout session started! Timer running.', 'success');
  };

  // Inspect workout/routine from Saved Library
  const handleInspectWorkout = (workout) => {
    setPrefilledWorkout(workout);
    setPlannerTab('workout');
    setCurrentPage('planner');
  };

  const handleInspectRoutine = (routine) => {
    setPrefilledRoutine(routine);
    setPlannerTab('routine');
    setCurrentPage('planner');
  };

  // Analytics AI recommendations trigger
  const handlePrefillMuscles = (muscles) => {
    setPrefilledMuscles(muscles);
    setPlannerTab('workout');
    setCurrentPage('planner');
  };

  // Finish session tracker callback
  const handleFinishWorkout = () => {
    setActiveWorkout(null);
    setCurrentPage(user ? 'dashboard' : 'home');
    localStorage.removeItem('wg_active_session');
    setSavedSession(null);
  };

  const handleCancelWorkout = () => {
    setActiveWorkout(null);
    setCurrentPage(user ? 'dashboard' : 'home');
    showToast('Session cancelled', 'info');
    localStorage.removeItem('wg_active_session');
    setSavedSession(null);
  };

  const handleResumeWorkoutFromModal = () => {
    setExitWorkoutModalOpen(false);
    if (currentPage !== 'tracker') {
      setCurrentPage('tracker');
    }
  };

  const handleMinimizeWorkoutFromModal = () => {
    setExitWorkoutModalOpen(false);
    const fallbackPage = user ? 'dashboard' : 'home';
    setCurrentPage(fallbackPage);
    showToast('Workout running in background. Tap the pill below to resume anytime! ⚡', 'info');
  };

  const handleDiscardWorkoutFromModal = () => {
    setExitWorkoutModalOpen(false);
    handleCancelWorkout();
  };

  const handleResumeSavedSession = () => {
    if (savedSession) {
      setActiveWorkout(savedSession.workout);
      setCurrentPage('tracker');
      showToast('Resumed active workout! 💪', 'success');
    }
  };

  const handleDiscardSavedSession = () => {
    if (confirm('Are you sure you want to discard your saved workout progress? This cannot be undone.')) {
      localStorage.removeItem('wg_active_session');
      setSavedSession(null);
      showToast('Saved workout session discarded.', 'info');
    }
  };

  const sidebarLinks = [
    ...(user ? [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }] : []),
    ...(!user ? [{ id: 'home', label: 'Home', icon: Flame }] : []),
    { id: 'planner', label: 'Planner', icon: Calendar },
    ...(user ? [{ id: 'nutrition', label: 'Nutrition', icon: Apple }] : []),
    { id: 'library', label: 'Library', icon: FolderHeart },
    ...(user ? [
      { id: 'create', label: 'Exercises', icon: Dumbbell },
      { id: 'profile', label: 'Profile', icon: User }
    ] : [])
  ];

  return (
    <div className={`flex min-h-screen bg-background font-sans antialiased text-text-primary ${resolvedTheme === 'light' ? 'theme-light' : 'theme-dark dark'}`}>
      
      {/* Sidebar - Desktop */}
      <aside className={`hidden lg:flex flex-col ${sidebarCollapsed ? 'w-16 px-2' : 'w-60 px-3'} bg-surface border-r border-border py-4 shrink-0 sticky top-0 h-screen z-40 select-none transition-all duration-150 justify-between`}>
        <div className="space-y-6">
          
          {/* Logo Brand & Top Sidebar Toggle */}
          <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-2 justify-center' : 'justify-between px-2'}`}>
            <div 
              className="flex items-center gap-2 cursor-pointer" 
              onClick={() => setCurrentPage(user ? 'dashboard' : 'home')}
            >
              <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center text-accent-foreground shrink-0">
                <Dumbbell className="w-4 h-4" strokeWidth={1.75} />
              </div>
              {!sidebarCollapsed && (
                <span className="font-semibold text-sm tracking-tight text-text-primary select-none">
                  ForgeFit
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-subtle transition-colors cursor-pointer shrink-0"
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight className="w-4 h-4" strokeWidth={1.75} /> : <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />}
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-0.5" aria-label="Sidebar">
            {sidebarLinks.map((link) => {
              const isActive = currentPage === link.id;
              const IconComp = link.icon;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => setCurrentPage(link.id)}
                  className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-2.5'} py-2 rounded-md text-sm font-medium transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-accent-subtle text-accent'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface-subtle'
                  }`}
                  title={sidebarCollapsed ? link.label : undefined}
                >
                  <div className="flex items-center gap-2.5">
                    <IconComp className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    {!sidebarCollapsed && <span>{link.label}</span>}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <SidebarProfile user={user} sidebarCollapsed={sidebarCollapsed} />

        {/* Sync and Sign Out */}
        <div className="pt-3 border-t border-border space-y-0.5">
          {user && (
            <>
              <button
                type="button"
                onClick={handleSyncData}
                className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-0' : 'px-2.5'} py-2 rounded-md text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors cursor-pointer`}
                title={sidebarCollapsed ? 'Sync local data' : undefined}
              >
                <div className="flex items-center gap-2.5">
                  <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
                  {!sidebarCollapsed && <span>Sync data</span>}
                </div>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-0' : 'px-2.5'} py-2 rounded-md text-xs font-medium text-danger hover:bg-danger-subtle transition-colors cursor-pointer`}
                title={sidebarCollapsed ? 'Sign out' : undefined}
              >
                <div className="flex items-center gap-2.5">
                  <LogOut className="w-4 h-4" strokeWidth={1.75} />
                  {!sidebarCollapsed && <span>Sign out</span>}
                </div>
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Container Right Side */}
      <div className="flex-grow flex flex-col min-h-screen relative overflow-hidden pb-20 lg:pb-0">
        
        <div className="flex-1 flex flex-col overflow-y-auto min-h-screen bg-background text-text-primary">
          
          {/* Top Header Panel */}
          <header className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3 border-b border-border bg-surface">
            
            {/* Mobile Brand Logo */}
            <div 
              className="lg:hidden flex items-center gap-2 cursor-pointer select-none order-1 shrink-0"
              onClick={() => setCurrentPage(user ? 'dashboard' : 'home')}
            >
              <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center text-accent-foreground shrink-0">
                <Dumbbell className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <span className="font-semibold text-sm tracking-tight text-text-primary">
                ForgeFit
              </span>
            </div>

            {/* User Profile Widget */}
            <div className="relative order-3 lg:order-1">
              <div 
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-surface-subtle border border-border hover:border-border-strong cursor-pointer select-none transition-colors"
                onClick={() => {
                  if (user) {
                    setCurrentPage('profile');
                  } else {
                    setAuthModalOpen(true);
                  }
                }}
              >
                {user ? (
                  user.avatar_url ? (
                    <img 
                      src={user.avatar_url} 
                      alt={user.name} 
                      className="w-6 h-6 rounded-full border border-border object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-accent-subtle border border-accent/30 flex items-center justify-center text-accent font-semibold text-xs shrink-0">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                  )
                ) : (
                  <div className="w-6 h-6 rounded-full bg-surface border border-border flex items-center justify-center text-text-secondary font-medium text-xs shrink-0">
                    G
                  </div>
                )}
                
                <div className="text-left shrink-0 hidden sm:block">
                  <span className="text-xs font-medium text-text-primary block leading-tight">
                    {user ? user.name : 'Guest'}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Header: Date (only shown on dashboard) */}
            {currentPage === 'dashboard' && (
              <div className="flex items-center gap-2 order-2 lg:order-3">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarOpen(!calendarOpen);
                      setCalendarMonth(selectedDate.getMonth());
                      setCalendarYear(selectedDate.getFullYear());
                    }}
                    className="px-2.5 py-1.5 rounded-md bg-surface-subtle border border-border hover:border-border-strong font-medium text-xs flex items-center gap-1.5 cursor-pointer select-none text-text-primary tabular-nums"
                  >
                    <Calendar className="w-3.5 h-3.5 text-text-muted" strokeWidth={1.75} />
                    <span>
                      {selectedDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </button>

                  {calendarOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setCalendarOpen(false)} />
                      <div className="absolute left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-0 mt-2 w-64 rounded-lg bg-surface border border-border p-3 z-50 text-text-primary">
                        <div className="flex items-center justify-between mb-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (calendarMonth === 0) {
                                setCalendarMonth(11);
                                setCalendarYear(prev => prev - 1);
                              } else {
                                setCalendarMonth(prev => prev - 1);
                              }
                            }}
                            className="p-1 rounded-md hover:bg-surface-subtle border border-border cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                          <span className="font-semibold text-xs text-text-primary">
                            {new Date(calendarYear, calendarMonth).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (calendarMonth === 11) {
                                setCalendarMonth(0);
                                setCalendarYear(prev => prev + 1);
                              } else {
                                setCalendarMonth(prev => prev + 1);
                              }
                            }}
                            className="p-1 rounded-md hover:bg-surface-subtle border border-border cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-text-muted font-medium mb-1">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((label, idx) => (
                            <div key={idx}>{label}</div>
                          ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                          {getCalendarGrid(calendarMonth, calendarYear).map((dayDate, idx) => {
                            if (!dayDate) return <div key={idx} className="aspect-square" />;
                            const isSelected = selectedDate.getDate() === dayDate.getDate() &&
                                              selectedDate.getMonth() === dayDate.getMonth() &&
                                              selectedDate.getFullYear() === dayDate.getFullYear();
                            const isToday = new Date().getDate() === dayDate.getDate() &&
                                            new Date().getMonth() === dayDate.getMonth() &&
                                            new Date().getFullYear() === dayDate.getFullYear();
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => {
                                  setSelectedDate(dayDate);
                                  setCalendarOpen(false);
                                }}
                                className={`aspect-square rounded-md text-xs font-medium tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-accent text-accent-foreground'
                                    : isToday
                                      ? 'bg-accent-subtle text-accent border border-accent/30'
                                      : 'hover:bg-surface-subtle text-text-secondary hover:text-text-primary'
                                }`}
                              >
                                {dayDate.getDate()}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-border flex justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              const today = new Date();
                              setSelectedDate(today);
                              setCalendarMonth(today.getMonth());
                              setCalendarYear(today.getFullYear());
                              setCalendarOpen(false);
                            }}
                            className="text-xs font-medium text-accent hover:underline cursor-pointer"
                          >
                            Today
                          </button>
                          <button
                            type="button"
                            onClick={() => setCalendarOpen(false)}
                            className="text-xs font-medium text-text-muted hover:text-text-primary cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setFilterDropdownOpen(!filterDropdownOpen)}
                    className="px-2.5 py-1.5 rounded-md bg-surface-subtle border border-border hover:border-border-strong font-medium text-xs flex items-center gap-1 cursor-pointer select-none text-text-primary"
                  >
                    <span>{currentFilter}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-text-muted" strokeWidth={1.75} />
                  </button>

                  {filterDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setFilterDropdownOpen(false)} />
                      <div className="absolute right-0 mt-2 w-32 rounded-md bg-surface border border-border p-1 z-50 text-left">
                        {['Today', 'Weekly', 'Monthly', 'Yearly'].map(option => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              setCurrentFilter(option);
                              setFilterDropdownOpen(false);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-sm text-xs font-medium text-left cursor-pointer transition-colors ${
                              currentFilter === option ? 'bg-accent-subtle text-accent' : 'text-text-secondary hover:bg-surface-subtle hover:text-text-primary'
                            }`}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </header>

          {/* Active SPA Tab Container */}
          <main className="flex-grow overflow-x-hidden">
            
            {/* Active Workout Saved Session Resume Banner */}
            {savedSession && currentPage !== 'tracker' && (
              <div className="w-full max-w-5xl mx-auto px-4 pt-4">
                <div className="rounded-lg p-3.5 bg-surface border border-accent/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-accent block">Paused workout</span>
                    <p className="text-sm font-medium text-text-primary">
                      {savedSession.workout?.name || 'Workout session'} ·{' '}
                      <span className="tabular-nums text-text-muted">
                        {Math.floor(savedSession.elapsedSeconds / 60)}m {savedSession.elapsedSeconds % 60}s
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleDiscardSavedSession}
                      className="px-3 py-1.5 rounded-md bg-surface-subtle border border-border text-xs font-medium text-text-secondary hover:text-danger cursor-pointer"
                    >
                      Discard
                    </button>
                    <button
                      type="button"
                      onClick={handleResumeSavedSession}
                      className="px-3 py-1.5 rounded-md bg-accent text-accent-foreground text-xs font-medium hover:bg-accent-hover cursor-pointer"
                    >
                      Resume
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* SPA tab routing */}
            {currentPage === 'dashboard' && (
              <DashboardTab
                key={user ? user.id : 'guest'}
                user={user}
                showToast={showToast}
                onPrefillGenerator={handlePrefillMuscles}
                currentFilter={currentFilter}
                selectedDate={selectedDate}
                onNavigate={setCurrentPage}
                onStartWorkout={handleStartWorkout}
                onSetPlannerTab={setPlannerTab}
              />
            )}

            {currentPage === 'home' && (
              <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
                <div className="space-y-3 border-b border-border pb-6">
                  <h1 className="text-xl font-semibold text-text-primary">
                    ForgeFit
                  </h1>
                  <p className="text-sm text-text-secondary max-w-lg">
                    Log sets, reps, weight, meals, and weekly training routines. Works offline with local storage or syncs when signed in.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPlannerTab('workout');
                        setCurrentPage('planner');
                      }}
                      className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-accent-foreground text-sm font-medium transition-colors cursor-pointer"
                    >
                      Generate workout
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlannerTab('routine');
                        setCurrentPage('planner');
                      }}
                      className="px-4 py-2 rounded-md bg-surface border border-border hover:bg-surface-subtle text-text-primary text-sm font-medium transition-colors cursor-pointer"
                    >
                      Build routine
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="px-4 py-2 rounded-md bg-transparent hover:bg-surface-subtle text-text-secondary text-sm font-medium transition-colors cursor-pointer"
                    >
                      Sign in
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="border border-border rounded-lg bg-surface p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-text-primary">Workout logging</h3>
                    <p className="text-xs text-text-muted">Dense set/rep/weight tables with previous performance inline.</p>
                  </div>
                  <div className="border border-border rounded-lg bg-surface p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-text-primary">Plan generation</h3>
                    <p className="text-xs text-text-muted">Single-session and weekly split builder with swap &amp; edit.</p>
                  </div>
                  <div className="border border-border rounded-lg bg-surface p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-text-primary">Nutrition &amp; progress</h3>
                    <p className="text-xs text-text-muted">Daily macro bars, meal groups, bodyweight trend, and PRs.</p>
                  </div>
                </div>
              </div>
            )}

            {currentPage === 'planner' && (
              <PlannerTab
                user={user}
                showToast={showToast}
                onStartWorkout={handleStartWorkout}
                prefilledWorkout={prefilledWorkout}
                clearPrefill={() => setPrefilledWorkout(null)}
                clearPrefillWorkout={() => setPrefilledWorkout(null)}
                prefilledRoutine={prefilledRoutine}
                clearPrefillRoutine={() => setPrefilledRoutine(null)}
                clearPrefilledRoutine={() => setPrefilledRoutine(null)}
                prefilledMuscles={prefilledMuscles}
                clearPrefilledMuscles={() => setPrefilledMuscles(null)}
                setPrefilledWorkout={setPrefilledWorkout}
                plannerTab={plannerTab}
                activePlannerTab={plannerTab}
                setPlannerTab={setPlannerTab}
              />
            )}

            {currentPage === 'library' && (
              <LibraryTab
                user={user}
                showToast={showToast}
                onStartWorkout={handleStartWorkout}
                onInspectWorkout={handleInspectWorkout}
                onInspectRoutine={handleInspectRoutine}
              />
            )}

            {currentPage === 'create' && (
              <CreateTab
                user={user}
                showToast={showToast}
              />
            )}

            {currentPage === 'tracker' && (
              <TrackerTab
                user={user}
                showToast={showToast}
                workout={activeWorkout}
                activeWorkout={activeWorkout}
                onFinishWorkout={handleFinishWorkout}
                onFinish={handleFinishWorkout}
                onCancelWorkout={handleCancelWorkout}
                onCancel={handleCancelWorkout}
              />
            )}

            {currentPage === 'nutrition' && (
              <NutritionTab
                user={user}
                showToast={showToast}
                selectedDate={selectedDate}
                currentFilter={currentFilter}
              />
            )}

            {currentPage === 'profile' && (
              <ProfileTab
                user={user}
                showToast={showToast}
                onStartWorkout={handleStartWorkout}
                onInspectWorkout={handleInspectWorkout}
                onInspectRoutine={handleInspectRoutine}
                onSignOut={handleSignOut}
                onDeleteAccount={handleDeleteAccount}
                themeSetting={themeSetting}
                onChangeTheme={handleChangeTheme}
                systemTheme={systemTheme}
                motivationEnabled={motivationEnabled}
                onToggleMotivation={handleToggleMotivation}
                motivationHours={motivationHours}
                onToggleHour={handleToggleHour}
                mealRemindersEnabled={mealRemindersEnabled}
                onToggleMealReminders={handleToggleMealReminders}
                onSyncData={handleSyncData}
              />
            )}

          </main>
        </div>
      </div>

      {/* Toast Notifications */}
      <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-[9997] flex flex-col gap-2 pointer-events-none">
        {toasts.map(toast => {
          const typeCls = toast.type === 'error'
            ? 'bg-accent-rose border-accent-rose'
            : toast.type === 'info'
            ? 'bg-accent-indigo border-accent-indigo'
            : 'bg-surface border-border';

          return (
            <div
              key={toast.id}
              className={`px-4 py-3 rounded-2xl border shadow-lg text-xs font-bold flex items-center gap-2 pointer-events-auto transition-all animate-fade-in min-w-[200px] max-w-[320px] ${typeCls}`}
              style={{ color: '#ffffff' }}
            >
              <span style={{ color: '#ffffff' }}>{toast.type === 'error' ? '✕' : toast.type === 'info' ? 'ℹ' : '✓'}</span>
              <span style={{ color: '#ffffff' }}>{toast.message}</span>
            </div>
          );
        })}
      </div>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(userData) => {
          clearUserCaches();
          setUser(userData);
          localStorage.setItem('wg_user', JSON.stringify(userData));
          setTimeout(() => {
            handleSyncData();
          }, 500);
        }}
        showToast={showToast}
      />

      {/* Onboarding Profile Setup Modal */}
      <ProfileSetupModal
        isOpen={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSaveSuccess={(userData) => setUser(userData)}
        showToast={showToast}
        user={user}
      />

      {/* Exit Workout Confirmation Modal */}
      <ExitWorkoutModal
        isOpen={exitWorkoutModalOpen}
        onResume={handleResumeWorkoutFromModal}
        onMinimize={handleMinimizeWorkoutFromModal}
        onDiscard={handleDiscardWorkoutFromModal}
        workoutName={activeWorkout?.name}
        resolvedTheme={resolvedTheme}
      />

      {/* Persistent Floating AI Chat Coach */}
      {user && <AiChatPopup user={user} showToast={showToast} />}

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        user={user}
        activeWorkout={activeWorkout}
        savedSession={savedSession}
        onOpenAuth={() => setAuthModalOpen(true)}
        resolvedTheme={resolvedTheme}
      />
    </div>
  );
}