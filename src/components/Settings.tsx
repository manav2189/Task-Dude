import React, { useState } from 'react';
import { User } from '../types';
import { LogOut, Trash2, AlertTriangle, X, ShieldAlert, Copy, Check, FileJson, FileSpreadsheet } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function Settings({ token, user, onUpdate, onLogout }: { token: string, user: User, onUpdate: (user: User) => void, onLogout: () => void, vibe: string }) {
  const [username, setUsername] = useState(user.username);
  const [password, setPassword] = useState('');
  const [uiVibe, setUiVibe] = useState(user.uiVibe);
  const [assistantPersona, setAssistantPersona] = useState(user.assistantPersona);
  const [msg, setMsg] = useState('');
  
  // Confirmation states
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloadingJSON, setDownloadingJSON] = useState(false);
  const [downloadingCSV, setDownloadingCSV] = useState(false);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ 
          username, 
          password: password ? password : undefined, 
          uiVibe, 
          assistantPersona 
        })
      });
      const data = await res.json();
      if (res.ok) {
        onUpdate(data.user);
        setPassword('');
        setMsg('Profile updated successfully!');
        setTimeout(() => setMsg(''), 3000);
      } else {
        setMsg(data.error);
      }
    } catch (e) {
      setMsg('Error updating profile');
    }
  };

  const handleCopyUid = () => {
    navigator.clipboard.writeText(user.uid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const executeDeleteAccount = async () => {
    if (deleteConfirmationText.toLowerCase() !== 'delete') return;
    try {
      await fetch('/api/profile', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      setShowDeleteModal(false);
      onLogout();
    } catch (e) {
      console.error(e);
      setMsg('Failed to delete account.');
    }
  };

  const handleDownloadJSON = async () => {
    try {
      setDownloadingJSON(true);
      const res = await fetch('/api/tasks', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch tasks');
      const taskList = await res.json();

      const total = taskList.length;
      const completed = taskList.filter((t: any) => t.completed).length;
      const pending = total - completed;
      const rate = total > 0 ? ((completed / total) * 100).toFixed(1) + '%' : '0%';
      const totalMinutes = taskList.reduce((acc: number, t: any) => acc + (t.completed ? (t.expectedTime || 0) : 0), 0);
      const priorityStats = {
        high: taskList.filter((t: any) => t.priority === 'high' && t.completed).length,
        medium: taskList.filter((t: any) => t.priority === 'medium' && t.completed).length,
        low: taskList.filter((t: any) => t.priority === 'low' && t.completed).length,
      };

      const dataPayload = {
        user: {
          username: user.username,
          xp: user.xp || 0,
          streak: user.streak || 0,
          uiVibe: user.uiVibe,
          exportedAt: new Date().toISOString(),
        },
        analytics: {
          totalTasks: total,
          completedTasks: completed,
          pendingTasks: pending,
          completionRate: rate,
          totalMinutesFocused: totalMinutes,
          completedByPriority: priorityStats,
        },
        tasks: taskList
      };

      const blob = new Blob([JSON.stringify(dataPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `focus_app_data_${user.username}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      setMsg('Failed to download JSON data.');
      setTimeout(() => setMsg(''), 4000);
    } finally {
      setDownloadingJSON(false);
    }
  };

  const handleDownloadCSV = async () => {
    try {
      setDownloadingCSV(true);
      const res = await fetch('/api/tasks', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch tasks');
      const taskList = await res.json();

      const headers = ['Task ID', 'Title', 'Description', 'Priority', 'Expected Duration (Mins)', 'Completed', 'Deadline', 'Created At', 'Completed At'];
      
      const escapeCSV = (val: any) => {
        if (val === null || val === undefined) return '';
        let str = String(val);
        str = str.replace(/"/g, '""');
        if (str.includes(',') || str.includes('\n') || str.includes('\r') || str.includes('"')) {
          return `"${str}"`;
        }
        return str;
      };

      const rows = taskList.map((t: any) => [
        t.id,
        t.title,
        t.description || '',
        t.priority,
        t.expectedTime || 0,
        t.completed ? 'Yes' : 'No',
        t.deadline ? new Date(t.deadline).toISOString() : '',
        t.createdAt ? new Date(t.createdAt).toISOString() : '',
        t.completedAt ? new Date(t.completedAt).toISOString() : ''
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map((row: any[]) => row.map(escapeCSV).join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `focus_app_tasks_${user.username}_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      setMsg('Failed to download CSV data.');
      setTimeout(() => setMsg(''), 4000);
    } finally {
      setDownloadingCSV(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <h2 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-2">System Configuration</h2>

      <div className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-8 rounded-xl flex flex-col gap-8 relative">
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl">
          <p className="text-[10px] uppercase tracking-widest text-amber-600 dark:text-amber-500 mb-2 font-bold">UID Notice</p>
          <p className="text-xs text-[var(--text-main)] leading-snug mb-3 opacity-90">Your unique ID is <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{user.uid}</span>. Save this securely; it is required for all future logins.</p>
        </div>

        <form onSubmit={handleUpdate} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-2">Username</label>
              <input 
                type="text" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-3 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-2">New Password (leave blank to keep)</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-3 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-2">UI Style</label>
              <select 
                value={uiVibe}
                onChange={(e) => setUiVibe(e.target.value)}
                className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-3 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all appearance-none"
              >
                <option value="student">Student</option>
                <option value="professional">Professional</option>
                <option value="entrepreneur">Entrepreneur</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-2">AI Assistant Persona</label>
              <select 
                value={assistantPersona}
                onChange={(e) => setAssistantPersona(e.target.value)}
                className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-3 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all appearance-none"
              >
                <option value="friendly">Friendly & Supportive</option>
                <option value="neutral">Neutral & Robotic</option>
                <option value="strict">Strict & Ruthless</option>
              </select>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-between border-t border-[var(--border-subtle)] mt-6">
            <button type="submit" className="px-6 py-2.5 rounded-lg font-bold text-xs uppercase tracking-widest bg-[var(--text-main)] text-[var(--bg-base)] hover:opacity-80 transition-colors">
              Save Changes
            </button>
            {msg && <span className="text-xs uppercase tracking-widest text-green-400 font-bold">{msg}</span>}
          </div>
        </form>

        <div className="mt-8 pt-8 border-t border-[var(--border-subtle)]">
          <h3 className="text-xs uppercase tracking-[0.2em] text-blue-500 mb-2">Data Portability</h3>
          <p className="text-xs text-[var(--text-muted)] mb-4">Download a complete copy of your tasks, priority categories, focus timelines, and active streaks for backups or personal analysis.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
            <button 
              type="button"
              disabled={downloadingJSON || downloadingCSV}
              onClick={handleDownloadJSON}
              className="w-full px-4 py-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 hover:bg-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-xs uppercase font-bold tracking-widest rounded-xl transition-all inline-flex items-center justify-center gap-2"
            >
              <FileJson size={14} className={downloadingJSON ? 'animate-bounce' : ''} />
              {downloadingJSON ? 'Downloading JSON...' : 'JSON Portfolio'}
            </button>
            <button 
              type="button"
              disabled={downloadingJSON || downloadingCSV}
              onClick={handleDownloadCSV}
              className="w-full px-4 py-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-xs uppercase font-bold tracking-widest rounded-xl transition-all inline-flex items-center justify-center gap-2"
            >
              <FileSpreadsheet size={14} className={downloadingCSV ? 'animate-bounce' : ''} />
              {downloadingCSV ? 'Downloading CSV...' : 'CSV Task Log'}
            </button>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-red-500/20 space-y-6">
          <div>
            <h3 className="text-xs uppercase tracking-[0.2em] text-red-500 mb-2">Logout</h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">You will need your UID (<span className="text-amber-600 dark:text-amber-400 font-mono font-bold">{user.uid}</span>) to log back in. Ensure you have it saved.</p>
            <button 
              type="button"
              onClick={() => setShowLogoutModal(true)} 
              className="px-4 py-2 bg-[var(--border-subtle)] border border-[var(--border-subtle)] text-[var(--text-main)] text-xs uppercase font-bold tracking-widest rounded-lg hover:bg-[var(--border-subtle)] transition-colors inline-flex items-center gap-2"
            >
              <LogOut size={14} />
              Log Out
            </button>
          </div>
          
          <div>
            <h3 className="text-xs uppercase tracking-[0.2em] text-red-500 mb-2">Danger Zone</h3>
            <p className="text-xs text-[var(--text-muted)] mb-4">Deleting your account is permanent. All tasks and friend connections will be wiped.</p>
            <button 
              type="button"
              onClick={() => {
                setDeleteConfirmationText('');
                setShowDeleteModal(true);
              }} 
              className="px-4 py-2 bg-red-500/10 border border-red-500/20 text-red-400 text-xs uppercase font-bold tracking-widest rounded-lg hover:bg-red-500/20 transition-colors inline-flex items-center gap-2"
            >
              <Trash2 size={14} />
              Delete Account
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modals Overlay */}
      <AnimatePresence>
        {/* LOGOUT CONFIRMATION MODAL */}
        {showLogoutModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 md:p-8 rounded-2xl max-w-md w-full shadow-2xl relative flex flex-col gap-5 text-center"
            >
              <button 
                onClick={() => setShowLogoutModal(false)}
                className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                title="Close"
              >
                <X size={18} />
              </button>

              <div className="w-12 h-12 rounded-full bg-amber-500/15 flex items-center justify-center mx-auto text-amber-500">
                <LogOut size={22} />
              </div>

              <div>
                <h4 className="text-lg font-bold text-[var(--text-main)] tracking-tight">Confirm Logout</h4>
                <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
                  Are you absolutely sure you want to log out? You will need your Unique ID (UID) to log back into this account.
                </p>
              </div>

              {/* UID Box copy reminder */}
              <div className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-4 rounded-xl flex flex-col items-center gap-2">
                <span className="text-[9px] uppercase tracking-widest text-[var(--text-muted)] font-bold">Your Unique ID (UID)</span>
                <span className="font-mono text-sm font-extrabold text-amber-500 tracking-wider break-all px-2 select-all">{user.uid}</span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="mt-1 flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[10px] font-bold uppercase tracking-wider text-[var(--text-main)] hover:bg-[var(--border-subtle)] transition-colors"
                >
                  {copied ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
                  {copied ? 'Copied!' : 'Copy UID'}
                </button>
              </div>

              <div className="flex gap-3 justify-end mt-2">
                <button
                  type="button"
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] hover:bg-[var(--border-subtle)] text-xs font-bold uppercase tracking-widest text-[var(--text-muted)] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowLogoutModal(false);
                    onLogout();
                  }}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-red-500 hover:bg-red-600 text-white text-xs font-bold uppercase tracking-widest shadow-lg shadow-red-500/10 transition-colors"
                >
                  Yes, Log Out
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* DELETE ACCOUNT CONFIRMATION MODAL */}
        {showDeleteModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[var(--bg-card)] border border-red-500/20 p-6 md:p-8 rounded-2xl max-w-md w-full shadow-2xl relative flex flex-col gap-5"
            >
              <button 
                onClick={() => setShowDeleteModal(false)}
                className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                title="Close"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-red-500/15 flex items-center justify-center text-red-500 shrink-0">
                  <ShieldAlert size={20} className="animate-pulse" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-red-500 tracking-tight">Irreversible Action</h4>
                  <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Danger Zone Warning</p>
                </div>
              </div>

              <div className="text-xs text-[var(--text-muted)] space-y-2.5 leading-relaxed bg-red-500/5 p-4 rounded-xl border border-red-500/10">
                <p className="font-semibold text-red-500/90">This cannot be undone.</p>
                <p>
                  Deleting your account will immediately and permanently destroy:
                </p>
                <ul className="list-disc list-inside space-y-1 pl-1 text-[var(--text-main)] font-medium">
                  <li>Your user profile and credentials</li>
                  <li>All focus tasks and history metrics</li>
                  <li>Your {user.streak}-day streak & {user.xp || 0} XP accumulated</li>
                  <li>All registered friend connections</li>
                </ul>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] font-bold">
                  To confirm deletion, please type <span className="text-red-500 font-extrabold font-mono">delete</span>:
                </label>
                <input 
                  type="text" 
                  value={deleteConfirmationText}
                  onChange={(e) => setDeleteConfirmationText(e.target.value)}
                  placeholder="type delete"
                  className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] focus:border-red-500 text-red-500 px-4 py-2.5 rounded-lg outline-none text-center font-mono font-bold text-sm tracking-widest transition-all"
                />
              </div>

              <div className="flex gap-3 justify-end mt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border-subtle)] hover:bg-[var(--border-subtle)] text-xs font-bold uppercase tracking-widest text-[var(--text-muted)] transition-colors"
                >
                  Keep Account
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmationText.toLowerCase() !== 'delete'}
                  onClick={executeDeleteAccount}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-zinc-700 disabled:text-zinc-500 disabled:cursor-not-allowed text-white text-xs font-bold uppercase tracking-widest shadow-lg shadow-red-900/15 transition-colors"
                >
                  Delete Forever
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
