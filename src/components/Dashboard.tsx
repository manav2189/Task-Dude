import React, { useState, useEffect } from 'react';
import { Task } from '../types';
import { CheckCircle2, Circle, Clock, Flame, Zap, Calendar, Hourglass, Bell, Search, Play, Square, Timer } from 'lucide-react';
import { format, differenceInMinutes, differenceInHours, isPast } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import Confetti from './Confetti';

export default function Dashboard({ token, vibe, xp, streak, onXpUpdate, focusTaskTitle, setFocusTaskTitle }: { token: string, vibe: string, xp?: number, streak?: number, onXpUpdate?: (newXp: number, newStreak?: number) => void, focusTaskTitle: string | null, setFocusTaskTitle: (t: string | null) => void }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newExpectedTime, setNewExpectedTime] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [notifiedKeys, setNotifiedKeys] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [confettiActive, setConfettiActive] = useState(false);

  const triggerConfetti = () => {
    setConfettiActive(true);
    setTimeout(() => {
      setConfettiActive(false);
    }, 5000);
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTimerRunning && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (timeLeft === 0 && isTimerRunning) {
      setIsTimerRunning(false);
      setFocusTaskTitle(null);
      setTimeLeft(25 * 60);
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification("Focus Session Complete", { body: "Great job! Take a short break." });
        }
      } catch (e) {
        console.warn("Notification blocked or unsupported:", e);
      }
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timeLeft, setFocusTaskTitle]);

  const startFocusSession = (taskTitle: string) => {
    setFocusTaskTitle(taskTitle);
    setTimeLeft(25 * 60);
    setIsTimerRunning(true);
  };
  
  const stopFocusSession = () => {
    setIsTimerRunning(false);
    setFocusTaskTitle(null);
    setTimeLeft(25 * 60);
  };

  useEffect(() => {
    fetchTasks();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    // Request notification permission if not granted
    try {
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(err => {
          console.warn("Notification permission request rejected:", err);
        });
      }
    } catch (e) {
      console.warn("Notification permission request unsupported or restricted in this environment:", e);
    }
  }, []);

  useEffect(() => {
    // Check for upcoming deadlines
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
    } catch (e) {
      return;
    }

    tasks.forEach(task => {
      if (!task.completed && task.deadline) {
        const deadlineDate = new Date(task.deadline);
        const minsDiff = differenceInMinutes(deadlineDate, currentTime);

        // 1. 10 Minutes left to touch deadline
        if (minsDiff <= 10 && minsDiff > 0) {
          const key = `task-${task.id}-10m`;
          if (!notifiedKeys.has(key)) {
            try {
              new Notification('Deadline Approaching! ⚠️', {
                body: `Only 10 minutes left to complete "${task.title}"! Touch the deadline now to secure your XP.`,
                icon: '/favicon.ico'
              });
            } catch (e) {
              console.warn("Failed to trigger deadline approaching notification:", e);
            }
            setNotifiedKeys(prev => {
              const next = new Set(prev);
              next.add(key);
              return next;
            });
          }
        }

        // 2. Task is due (due now)
        if (minsDiff <= 0 && minsDiff >= -2) {
          const key = `task-${task.id}-due`;
          if (!notifiedKeys.has(key)) {
            try {
              new Notification('Task is Due Now! 🚨', {
                body: `"${task.title}" is due right now! Complete it immediately.`,
                icon: '/favicon.ico'
              });
            } catch (e) {
              console.warn("Failed to trigger task due notification:", e);
            }
            setNotifiedKeys(prev => {
              const next = new Set(prev);
              next.add(key);
              return next;
            });
          }
        }
      }
    });
  }, [currentTime, tasks, notifiedKeys]);

  useEffect(() => {
    // Check for streak milestones approaching and celebrated
    if (!streak) return;

    const milestones = [3, 5, 7, 10, 15, 30, 50, 100, 365];
    milestones.forEach(milestone => {
      // In-app Confetti celebration (works regardless of browser notification permission)
      if (streak === milestone) {
        const confKey = `confetti-milestone-${milestone}-celebrated`;
        if (!localStorage.getItem(confKey)) {
          triggerConfetti();
          localStorage.setItem(confKey, 'true');
        }
      }

      // Browser Notifications
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          if (streak === milestone - 1) {
            const key = `streak-milestone-${milestone}-approaching`;
            if (!localStorage.getItem(key)) {
              try {
                new Notification('Streak Milestone Approaching! 🔥', {
                  body: `You are on a ${streak}-day streak! You are just 1 day away from a ${milestone}-day milestone. Complete a task today to keep the momentum!`,
                  icon: '/favicon.ico'
                });
              } catch (e) {
                console.warn("Failed to trigger streak milestone approaching notification:", e);
              }
              localStorage.setItem(key, 'true');
            }
          } else if (streak === milestone) {
            const key = `streak-milestone-${milestone}-reached`;
            if (!localStorage.getItem(key)) {
              try {
                new Notification('Milestone Reached! 🎉', {
                  body: `Incredible! You have officially achieved a ${milestone}-day focus streak! Keep shining!`,
                  icon: '/favicon.ico'
                });
              } catch (e) {
                console.warn("Failed to trigger milestone reached notification:", e);
              }
              localStorage.setItem(key, 'true');
            }
          }
        }
      } catch (e) {
        console.warn("Streak notification handling unsupported in this environment:", e);
      }
    });
  }, [streak]);

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      // Ensure unique by ID just in case
      const uniqueData = data.filter((v: Task, i: number, a: Task[]) => a.findIndex(t => (t.id === v.id)) === i);
      setTasks(uniqueData);
    } catch (e) {
      console.error(e);
    }
  };

  const playSound = (type: 'success' | 'pop' | 'alarm') => {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'success') {
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
      gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.5);
    } else if (type === 'pop') {
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(400, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.2);
    } else if (type === 'alarm') {
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
      oscillator.frequency.setValueAtTime(1200, audioCtx.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.4, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 0.3);
    }
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;

    setIsGenerating(true);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ 
          title: newTask,
          description: newDescription,
          deadline: newDeadline ? new Date(newDeadline).toISOString() : null,
          expectedTime: newExpectedTime || null
        })
      });
      const data = await res.json();
      setTasks(prev => {
        if (prev.some(t => t.id === data.id)) return prev;
        return [data, ...prev];
      });
      setNewTask('');
      setNewDescription('');
      setNewDeadline('');
      setNewExpectedTime('');
      setShowAdvanced(false);
      playSound('pop');
      
      window.dispatchEvent(new CustomEvent('ai-reaction', { 
        detail: { event: 'task_added', taskTitle: data.title } 
      }));
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrioritize = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch('/api/tasks/prioritize', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.tasks && data.tasks.length > 0) {
        const uniqueData = data.tasks.filter((v: Task, i: number, a: Task[]) => a.findIndex(t => (t.id === v.id)) === i);
        setTasks(uniqueData);
        playSound('success');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  const [overdueTaskToVerify, setOverdueTaskToVerify] = useState<Task | null>(null);

  const toggleTask = async (id: number, completed: boolean, claimInDeadline?: boolean) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ completed: !completed, claimInDeadline })
      });
      const data = await res.json();
      
      if (data.task) {
        setTasks(tasks.map(t => t.id === id ? data.task : t));
        if (!completed) {
          playSound('success');
          
          if (claimInDeadline !== undefined) {
            const choiceLabel = claimInDeadline ? "Completed in deadline" : "Completed but not in deadline";
            window.dispatchEvent(new CustomEvent('ai-reaction', { 
              detail: { event: 'task_completed_late_choice', taskTitle: data.task.title, choice: choiceLabel } 
            }));
          } else {
            window.dispatchEvent(new CustomEvent('ai-reaction', { 
              detail: { event: 'task_completed', taskTitle: data.task.title } 
            }));
          }
          
          const originalTask = tasks.find(t => t.id === id);
          if (originalTask && originalTask.priority === 'high') {
            triggerConfetti();
          }
        }
      }
      
      if (data.newXp !== undefined && onXpUpdate) {
        onXpUpdate(data.newXp, data.newStreak);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleClick = (task: Task) => {
    if (!task.completed) {
      const isOverdue = task.deadline && isPast(new Date(task.deadline));
      if (isOverdue) {
        window.dispatchEvent(new CustomEvent('ai-reaction', { 
          detail: { event: 'task_overdue_warning', taskTitle: task.title } 
        }));
        setOverdueTaskToVerify(task);
        return;
      }
    }
    toggleTask(task.id, task.completed);
  };

  const getPriorityColor = (priority: string) => {
    if (priority === 'high') return 'bg-red-500/20 text-red-400 border border-red-500/30';
    if (priority === 'medium') return 'bg-orange-500/20 text-orange-400 border border-orange-500/30';
    return 'bg-gray-500/20 text-[var(--text-muted)] border border-gray-500/30';
  };

  const getPriorityLabel = (priority: string) => {
    if (priority === 'high') return 'P1';
    if (priority === 'medium') return 'P2';
    return 'P3';
  };

  const filteredTasks = tasks.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase()) || (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase())));
  const pendingTasks = filteredTasks.filter(t => !t.completed);
  const completedTasks = filteredTasks.filter(t => t.completed);

  // Calculate Rank from XP
  const getRank = (xpValue: number = 0) => {
    if (xpValue >= 1000) return { name: 'Grandmaster', icon: '🏆', color: 'text-yellow-600 dark:text-yellow-400' };
    if (xpValue >= 500) return { name: 'Master', icon: '💎', color: 'text-cyan-600 dark:text-cyan-400' };
    if (xpValue >= 200) return { name: 'Elite', icon: '🔥', color: 'text-orange-600 dark:text-orange-400' };
    if (xpValue >= 50) return { name: 'Apprentice', icon: '⭐', color: 'text-blue-600 dark:text-blue-400' };
    return { name: 'Novice', icon: '🌱', color: 'text-green-600 dark:text-green-400' };
  };

  const currentRank = getRank(xp);

  return (
    <div className="grid grid-cols-12 gap-8">
      <Confetti active={confettiActive} />
      <section className="col-span-12 md:col-span-8 flex flex-col gap-6">
        <div className="relative">
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            className="w-full bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] px-4 py-3 rounded-2xl outline-none focus:border-blue-500 transition-all"
          />
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
        </div>

        <div className="flex justify-between items-center">
          <h2 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Critical Tasks</h2>
          <span className="text-[10px] bg-blue-500/10 text-blue-400 px-2 py-1 rounded border border-blue-500/20">AI Sorted</span>
        </div>

        <form onSubmit={addTask} className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] rounded-2xl p-4 transition-all">
          <div className="relative">
            <input 
              type="text" 
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="What needs to be done?"
              className="w-full bg-transparent text-[var(--text-main)] px-2 py-2 text-lg outline-none placeholder-gray-600 font-medium"
              disabled={isGenerating}
            />
          </div>
          
          <AnimatePresence>
            {showAdvanced && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-4 px-2"
              >
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-1">Description (Optional)</label>
                  <textarea 
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Add more details..."
                    className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] px-3 py-2 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all resize-none h-20"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1">
                    <label className="block text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-1 flex items-center gap-1"><Calendar size={12}/> Deadline</label>
                    <input 
                      type="datetime-local" 
                      value={newDeadline}
                      onChange={(e) => setNewDeadline(e.target.value)}
                      className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] px-3 py-2 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-1 flex items-center gap-1"><Hourglass size={12}/> Expected Time (mins)</label>
                    <input 
                      type="number" 
                      min="1"
                      value={newExpectedTime}
                      onChange={(e) => setNewExpectedTime(e.target.value)}
                      placeholder="e.g. 30"
                      className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] px-3 py-2 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all"
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-col sm:flex-row justify-between items-center mt-4 px-2 gap-4 sm:gap-0">
            <button 
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors w-full sm:w-auto text-center sm:text-left"
            >
              {showAdvanced ? 'Hide Details' : 'Add Details (Deadline, Time)'}
            </button>
            <button 
              type="submit" 
              disabled={isGenerating || !newTask.trim()}
              className="w-full sm:w-auto px-6 py-2.5 flex items-center justify-center font-bold text-xs uppercase tracking-widest bg-[var(--text-main)] text-[var(--bg-base)] hover:opacity-80 rounded-xl disabled:opacity-50 transition-colors shadow-lg shadow-blue-500/10"
            >
              {isGenerating ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        </form>

        <div className="flex items-center justify-between mt-4">
          <h2 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Pending Tasks</h2>
          <button 
            onClick={handlePrioritize}
            disabled={isGenerating || pendingTasks.length === 0}
            className="flex items-center gap-2 text-xs font-bold text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
          >
            <Zap size={14} />
            {isGenerating ? 'Prioritizing...' : 'AI Prioritize'}
          </button>
        </div>

        <div className="space-y-3">
          <AnimatePresence>
            {pendingTasks.map(task => (
              <motion.div 
                key={task.id} 
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
                layout
                className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-5 rounded-2xl flex items-start justify-between group"
              >
                <div className="flex items-start gap-4 flex-1">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-1 ${getPriorityColor(task.priority)}`}>
                    <span className="text-xs font-bold">{getPriorityLabel(task.priority)}</span>
                  </div>
                  <div className="flex-1 min-w-0 pr-4">
                    <h3 className="font-medium text-[var(--text-main)] text-base truncate">{task.title}</h3>
                    {task.description && <p className="text-sm text-[var(--text-muted)] mt-1 line-clamp-2">{task.description}</p>}
                    
                    <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-[var(--text-muted)]">
                      <span>Added {format(new Date(task.createdAt), 'MMM d, h:mm a')}</span>
                      {task.expectedTime && (
                        <span className="flex items-center gap-1 bg-[var(--border-subtle)] px-2 py-1 rounded text-[var(--text-muted)]"><Hourglass size={10}/> {task.expectedTime}m</span>
                      )}
                      {task.deadline && (
                        <span className={`flex items-center gap-1 px-2 py-1 rounded font-medium ${isPast(new Date(task.deadline)) ? 'bg-red-500/20 text-red-400' : (!isPast(new Date(task.deadline)) && differenceInHours(new Date(task.deadline), currentTime) <= 24) ? 'bg-orange-500/20 text-orange-400 animate-pulse ring-1 ring-orange-500/50' : 'bg-amber-500/10 text-amber-500/80'}`}>
                          {(!isPast(new Date(task.deadline)) && differenceInHours(new Date(task.deadline), currentTime) <= 24) ? <Flame size={10} /> : <Calendar size={10}/>} Due {format(new Date(task.deadline), 'MMM d, h:mm a')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2 shrink-0 mt-2">
                  <button onClick={() => handleToggleClick(task)} className="w-8 h-8 rounded-full border border-[var(--border-subtle)] flex items-center justify-center hover:bg-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors" title="Mark as complete">
                    <Circle size={16} />
                  </button>
                  <button onClick={() => startFocusSession(task.title)} className="w-8 h-8 rounded-full border border-blue-500/30 flex items-center justify-center bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition-colors" title="Start Focus Session">
                    <Timer size={14} />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {pendingTasks.length === 0 && (
            <div className="py-12 text-center text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-2xl">
              <p className="text-sm">All caught up! Time to relax or set new goals.</p>
            </div>
          )}
        </div>

        {completedTasks.length > 0 && (
          <div className="mt-8">
            <h2 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-4">Completed</h2>
            <div className="space-y-3 opacity-50 hover:opacity-100 transition-opacity duration-300">
              <AnimatePresence>
                {completedTasks.map(task => (
                  <motion.div 
                    key={task.id} 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    layout
                    className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-4 rounded-xl flex items-center justify-between"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${getPriorityColor(task.priority)} opacity-50`}>
                        <span className="text-[10px] font-bold">{getPriorityLabel(task.priority)}</span>
                      </div>
                      <div className="truncate">
                        <h3 className="font-medium text-[var(--text-main)] line-through text-sm truncate">{task.title}</h3>
                      </div>
                    </div>
                    <button onClick={() => handleToggleClick(task)} className="w-6 h-6 rounded-full border border-[var(--border-subtle)] flex items-center justify-center text-green-500 hover:bg-[var(--border-subtle)] transition-colors shrink-0">
                      <CheckCircle2 size={14} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        )}
      </section>

      <section className="col-span-12 md:col-span-4 flex flex-col gap-6 md:border-l md:border-[var(--border-subtle)] md:pl-8">
        
        {/* Pomodoro Timer */}
        {focusTaskTitle && (
          <div className="p-6 rounded-3xl bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-blue-500/30 text-center flex flex-col items-center justify-center shadow-2xl relative overflow-hidden ring-1 ring-blue-500/20">
            <div className="absolute inset-0 bg-blue-500/5 animate-pulse"></div>
            <Timer className="text-blue-400 mb-3 relative z-10" size={24} />
            <h3 className="text-4xl font-light tracking-tight text-[var(--text-main)] mb-1 font-mono relative z-10">
              {Math.floor(timeLeft / 60).toString().padStart(2, '0')}:{(timeLeft % 60).toString().padStart(2, '0')}
            </h3>
            <p className="text-xs font-medium text-blue-400 mb-4 relative z-10 truncate w-full px-4">{focusTaskTitle}</p>
            
            <div className="flex items-center gap-3 relative z-10">
              {isTimerRunning ? (
                <button onClick={() => setIsTimerRunning(false)} className="w-10 h-10 rounded-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-main)] hover:bg-[var(--border-subtle)] transition-colors">
                  <Square size={16} fill="currentColor" />
                </button>
              ) : (
                <button onClick={() => setIsTimerRunning(true)} className="w-10 h-10 rounded-full bg-blue-600 border border-blue-500 flex items-center justify-center text-white hover:bg-blue-500 transition-colors">
                  <Play size={16} fill="currentColor" />
                </button>
              )}
              <button onClick={stopFocusSession} className="text-[10px] uppercase tracking-widest font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] px-3 py-2 transition-colors">
                End Session
              </button>
            </div>
          </div>
        )}

        {/* Real-time Clock */}
        <div className="p-6 rounded-3xl bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] text-center flex flex-col items-center justify-center shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 blur-3xl rounded-full"></div>
          <Clock className="text-indigo-400 mb-3" size={24} />
          <h3 className="text-4xl font-light tracking-tight text-[var(--text-main)] mb-1 font-mono">
            {format(currentTime, 'h:mm')}
            <span className="text-xl text-[var(--text-muted)] ml-1">{format(currentTime, 'a')}</span>
          </h3>
          <p className="text-xs uppercase tracking-widest text-[var(--text-muted)]">{format(currentTime, 'EEEE, MMMM do')}</p>
        </div>

        {/* Rank & XP */}
        <div className="p-6 rounded-3xl bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-6 relative z-10">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-1">Current Rank</p>
              <h3 className={`text-xl font-bold flex items-center gap-2 ${currentRank.color}`}>
                {currentRank.icon} {currentRank.name}
              </h3>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-1">Total XP</p>
              <span className="text-xl font-mono text-[var(--text-main)]">{xp || 0}</span>
            </div>
          </div>
          
          <div className="relative z-10">
            <div className="h-2 bg-black rounded-full overflow-hidden border border-[var(--border-subtle)]">
              <div 
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" 
                style={{ width: `${Math.min(100, ((xp || 0) % 500) / 5)}%` }} 
              />
            </div>
            <p className="text-[10px] text-[var(--text-muted)] mt-2 text-right">Next rank in {500 - ((xp || 0) % 500)} XP</p>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-gradient-to-br from-blue-600/10 to-transparent border border-blue-500/20 relative overflow-hidden">
          <div className="relative z-10">
            <h4 className="text-sm font-semibold text-blue-600 dark:text-blue-300 mb-2 flex items-center gap-2"><Zap size={14}/> Productivity Insight</h4>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {pendingTasks.length > 0 
                ? `You have ${pendingTasks.filter(t => t.priority === 'high').length} critical tasks. High priority tasks grant more XP upon completion.`
                : "Great job! Your task list is clear. Take a break or add new goals."}
            </p>
          </div>
          <div className="absolute right-[-20px] top-[-20px] w-32 h-32 bg-blue-500/10 blur-3xl"></div>
        </div>
      </section>

      <AnimatePresence>
        {overdueTaskToVerify && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[var(--bg-panel)] border border-[var(--border-subtle)] p-6 rounded-2xl max-w-md w-full shadow-2xl space-y-5"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 bg-orange-500/15 border border-orange-500/20 text-orange-400 rounded-xl">
                  <Flame className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[var(--text-main)]">Are you sure you completed this task?</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1">Be honest with yourself! The deadline has passed.</p>
                </div>
              </div>

              <div className="bg-[var(--bg-card)] p-3.5 border border-[var(--border-subtle)] rounded-xl">
                <p className="text-[9px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">Task Title</p>
                <p className="font-semibold text-sm text-[var(--text-main)] mt-1">{overdueTaskToVerify.title}</p>
                {overdueTaskToVerify.deadline && (
                  <p className="text-xs text-red-400 mt-1 font-medium">Missed deadline: {format(new Date(overdueTaskToVerify.deadline), 'MMM d, h:mm a')}</p>
                )}
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <button 
                  type="button"
                  onClick={() => {
                    toggleTask(overdueTaskToVerify.id, overdueTaskToVerify.completed, true);
                    setOverdueTaskToVerify(null);
                  }}
                  className="w-full px-4 py-3 bg-blue-500/15 border border-blue-500/25 text-blue-400 hover:bg-blue-500/25 text-[11px] uppercase font-bold tracking-widest rounded-xl transition-all flex items-center justify-center text-center leading-normal"
                >
                  Completed in deadline (Claim XP & Keep Streak)
                </button>
                <button 
                  type="button"
                  onClick={() => {
                    toggleTask(overdueTaskToVerify.id, overdueTaskToVerify.completed, false);
                    setOverdueTaskToVerify(null);
                  }}
                  className="w-full px-4 py-3 bg-amber-500/15 border border-amber-500/25 text-amber-400 hover:bg-amber-500/25 text-[11px] uppercase font-bold tracking-widest rounded-xl transition-all flex items-center justify-center text-center leading-normal"
                >
                  Completed but not in deadline (50% XP & Streak Reset)
                </button>
                <button 
                  type="button"
                  onClick={() => setOverdueTaskToVerify(null)}
                  className="w-full px-4 py-3 bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] text-[11px] uppercase font-bold tracking-widest rounded-xl transition-all flex items-center justify-center"
                >
                  Not completed (Keep Incomplete)
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
