/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { User } from './types';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Analysis from './components/Analysis';
import Friends from './components/Friends';
import Settings from './components/Settings';
import Assistant from './components/Assistant';
import { LayoutDashboard, BarChart2, Users, Settings as SettingsIcon, LogOut, Zap, Sparkles } from 'lucide-react';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<'dashboard' | 'analysis' | 'friends' | 'settings'>('dashboard');
  const [focusTaskTitle, setFocusTaskTitle] = useState<string | null>(null);


  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogin = (newToken: string, newUser: User) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setFocusTaskTitle(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setFocusTaskTitle(null);
  };

  const updateUser = (updatedUser: User) => {
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  if (!token || !user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className={`h-[100dvh] bg-[var(--bg-base)] text-[var(--text-main)] font-sans flex flex-col overflow-hidden relative theme-${user.uiVibe || 'student'} transition-colors duration-500`}>
      {/* Header Section */}
      <header className="flex items-center justify-between px-4 py-4 md:px-8 md:py-6 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] transition-colors duration-500">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase tracking-[0.2em] text-blue-400 font-semibold">{user.uiVibe} Mode</span>
          <h1 className="text-lg md:text-xl font-medium tracking-tight capitalize">
            {currentView} <span className="text-[var(--text-muted)]">/</span> <span className="text-[var(--text-main)]">{user.username}</span>
          </h1>
        </div>
        <div className="flex items-center gap-4 md:gap-6">
          <div className="flex items-center gap-4">
            {/* Streak Stat */}
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] hidden sm:block">Streak</span>
              <div className="flex items-center gap-1.5">
                <span className="text-orange-500">
                  <Zap className="w-4 h-4 fill-current" />
                </span>
                <span className="text-sm font-bold text-[var(--text-main)]">{user.streak} <span className="hidden sm:inline">Days</span></span>
              </div>
            </div>

            <div className="h-6 w-px bg-[var(--border-subtle)]"></div>

            {/* XP Stat */}
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] hidden sm:block">XP Balance</span>
              <div className="flex items-center gap-1.5">
                <span className="text-indigo-500">
                  <Sparkles className="w-4 h-4 fill-current" />
                </span>
                <span className="text-sm font-bold text-[var(--text-main)]">{user.xp || 0} <span className="text-xs font-normal text-[var(--text-muted)]">XP</span></span>
              </div>
            </div>
          </div>
          <div className="h-8 w-px bg-[var(--border-subtle)] hidden sm:block"></div>
          <div className="hidden sm:flex items-center gap-3 bg-[var(--border-subtle)] px-4 py-2 rounded-full border border-[var(--border-subtle)]">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            <span className="text-xs font-mono">ID: {user.uid}</span>
          </div>
        </div>
      </header>

      {/* Main Content View */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8 relative">
        <div className="max-w-6xl mx-auto h-full pb-20 md:pb-0">
          {currentView === 'dashboard' && <Dashboard token={token} vibe={user.uiVibe} xp={user.xp} streak={user.streak} onXpUpdate={(xp, streak) => updateUser({ ...user, xp, streak: streak !== undefined ? streak : user.streak })} focusTaskTitle={focusTaskTitle} setFocusTaskTitle={setFocusTaskTitle} />}
          {currentView === 'analysis' && <Analysis token={token} vibe={user.uiVibe} />}
          {currentView === 'friends' && <Friends token={token} vibe={user.uiVibe} />}
          {currentView === 'settings' && <Settings token={token} user={user} onUpdate={updateUser} onLogout={handleLogout} vibe={user.uiVibe} />}
        </div>
      </main>

      {/* Bottom Bar: Navigation */}
      <footer className="h-16 md:h-20 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] flex items-center px-2 md:px-8 relative z-40 transition-colors duration-500">
        <nav className="w-full max-w-md mx-auto md:max-w-none md:flex-1 flex justify-around md:justify-center md:gap-16">
          <button onClick={() => setCurrentView('dashboard')} className={`flex flex-col items-center gap-1 transition-colors ${currentView === 'dashboard' ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
            <LayoutDashboard className="w-5 h-5 md:w-5 md:h-5" />
            <span className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest mt-1">Tasks</span>
          </button>
          <button onClick={() => setCurrentView('analysis')} className={`flex flex-col items-center gap-1 transition-colors ${currentView === 'analysis' ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
            <BarChart2 className="w-5 h-5 md:w-5 md:h-5" />
            <span className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest mt-1">Analytics</span>
          </button>
          <button onClick={() => setCurrentView('friends')} className={`flex flex-col items-center gap-1 transition-colors ${currentView === 'friends' ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
            <Users className="w-5 h-5 md:w-5 md:h-5" />
            <span className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest mt-1">Friends</span>
          </button>
          <button onClick={() => setCurrentView('settings')} className={`flex flex-col items-center gap-1 transition-colors ${currentView === 'settings' ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
            <SettingsIcon className="w-5 h-5 md:w-5 md:h-5" />
            <span className="text-[9px] md:text-[10px] uppercase font-bold tracking-widest mt-1">Settings</span>
          </button>
        </nav>
      </footer>

      {/* Assistant */}
      <Assistant token={token} persona={user.assistantPersona} vibe={user.uiVibe} focusTaskTitle={focusTaskTitle} />
    </div>
  );
}
