import React, { useState, useEffect, useMemo } from 'react';
import { Task } from '../types';
import { TrendingUp, CheckCircle, Clock, Sparkles, Activity, AlertTriangle, Info, Calendar, Award } from 'lucide-react';
import { format, subDays, isSameDay } from 'date-fns';

export default function Analysis({ token, vibe }: { token: string, vibe: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [report, setReport] = useState<string>('');
  const [loadingReport, setLoadingReport] = useState(false);
  const [activeTab, setActiveTab] = useState<'productivity' | 'procrastination'>('productivity');
  const [hoveredCell, setHoveredCell] = useState<{ day: number; hour: number; val: number } | null>(null);

  useEffect(() => {
    fetchTasks();
    fetchReport();
  }, []);

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setTasks(data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchReport = async () => {
    setLoadingReport(true);
    try {
      const res = await fetch('/api/analysis/report', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.report) setReport(data.report);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingReport(false);
    }
  };


  const today = new Date();
  const yesterday = subDays(today, 1);

  const completedToday = tasks.filter(t => t.completed && t.completedAt && isSameDay(new Date(t.completedAt), today)).length;
  const completedYesterday = tasks.filter(t => t.completed && t.completedAt && isSameDay(new Date(t.completedAt), yesterday)).length;
  
  const totalCompleted = tasks.filter(t => t.completed).length;
  const totalTasks = tasks.length;
  const completionRate = totalTasks ? Math.round((totalCompleted / totalTasks) * 100) : 0;

  const diffYesterday = completedToday - completedYesterday;

  // --- Heatmap Calculations ---
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  
  const isDemoData = useMemo(() => {
    return tasks.length === 0 || (totalCompleted === 0 && !tasks.some(t => t.deadline));
  }, [tasks, totalCompleted]);

  const { computedProductivity, computedProcrastination } = useMemo(() => {
    const prod = Array.from({ length: 7 }, () => Array(24).fill(0));
    const delay = Array.from({ length: 7 }, () => Array(24).fill(0));

    if (isDemoData) {
      // Seed realistic demo data
      // Mon-Fri core productive hours (9a-12p, 2p-5p)
      for (let d = 1; d <= 5; d++) {
        prod[d][9] = 5;
        prod[d][10] = 8;
        prod[d][11] = 4;
        prod[d][14] = 6;
        prod[d][15] = 9;
        prod[d][16] = 5;
      }
      // Weekend focus periods
      prod[0][11] = 3;
      prod[0][15] = 4;
      prod[6][10] = 4;
      prod[6][14] = 3;

      // Friday afternoon slumps / Procrastination
      delay[5][15] = 5;
      delay[5][16] = 9;
      delay[5][17] = 10;
      
      // Sunday evening preparations / anxiety delays
      delay[0][21] = 5;
      delay[0][22] = 8;
      delay[0][23] = 6;
      
      // Mid-week late night procrastinations
      for (let d = 1; d <= 4; d++) {
        delay[d][22] = 4;
        delay[d][23] = 6;
      }
    } else {
      tasks.forEach(task => {
        // Compute Productivity
        if (task.completed && task.completedAt) {
          const compDate = new Date(task.completedAt);
          if (!isNaN(compDate.getTime())) {
            const day = compDate.getDay();
            const hour = compDate.getHours();
            
            let weight = 1;
            if (task.priority === 'high') weight = 4;
            else if (task.priority === 'medium') weight = 2;
            
            prod[day][hour] += weight;
          }
        }

        // Compute Procrastination
        // 1. Overdue tasks
        if (!task.completed && task.deadline) {
          const deadlineDate = new Date(task.deadline);
          if (!isNaN(deadlineDate.getTime()) && deadlineDate < new Date()) {
            const day = deadlineDate.getDay();
            const hour = deadlineDate.getHours();
            
            let weight = 2;
            if (task.priority === 'high') weight = 4;
            else if (task.priority === 'low') weight = 1;
            
            delay[day][hour] += weight;
          }
        }
        // 2. Late completions
        if (task.completed && task.completedAt && task.deadline) {
          const compDate = new Date(task.completedAt);
          const deadlineDate = new Date(task.deadline);
          if (!isNaN(compDate.getTime()) && !isNaN(deadlineDate.getTime()) && compDate > deadlineDate) {
            const day = deadlineDate.getDay();
            const hour = deadlineDate.getHours();
            
            let weight = 1.5;
            if (task.priority === 'high') weight = 3;
            else if (task.priority === 'low') weight = 0.5;
            
            delay[day][hour] += weight;
          }
        }
      });
    }

    return { computedProductivity: prod, computedProcrastination: delay };
  }, [tasks, isDemoData]);

  // Compute Peak productivity & delay slots
  const insights = useMemo(() => {
    let peakProdDay = 0;
    let peakProdHour = 9;
    let maxProdVal = 0;

    let peakDelDay = 0;
    let peakDelHour = 15;
    let maxDelVal = 0;

    for (let d = 0; d < 7; d++) {
      for (let h = 0; h < 24; h++) {
        if (computedProductivity[d][h] > maxProdVal) {
          maxProdVal = computedProductivity[d][h];
          peakProdDay = d;
          peakProdHour = h;
        }
        if (computedProcrastination[d][h] > maxDelVal) {
          maxDelVal = computedProcrastination[d][h];
          peakDelDay = d;
          peakDelHour = h;
        }
      }
    }

    return { peakProdDay, peakProdHour, maxProdVal, peakDelDay, peakDelHour, maxDelVal };
  }, [computedProductivity, computedProcrastination]);

  const formatHour = (h: number) => {
    if (h === 0) return '12 AM';
    if (h === 12) return '12 PM';
    return h > 12 ? `${h - 12} PM` : `${h} AM`;
  };

  const getCellClass = (val: number, type: 'productivity' | 'procrastination') => {
    if (val === 0) return 'bg-zinc-200/40 dark:bg-zinc-800/20 border border-zinc-200/5 dark:border-zinc-800/10';
    
    if (type === 'productivity') {
      if (val <= 2) return 'bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-500/20';
      if (val <= 5) return 'bg-emerald-500/40 dark:bg-emerald-500/45 border border-emerald-500/30';
      if (val <= 8) return 'bg-emerald-500/70 dark:bg-emerald-500/70 border border-emerald-500/40';
      return 'bg-emerald-500 dark:bg-emerald-400 border border-emerald-600 dark:border-emerald-300 shadow-sm shadow-emerald-500/10';
    } else {
      if (val <= 2) return 'bg-rose-500/15 dark:bg-rose-500/20 border border-rose-500/20';
      if (val <= 5) return 'bg-rose-500/40 dark:bg-rose-500/45 border border-rose-500/30';
      if (val <= 8) return 'bg-rose-500/70 dark:bg-rose-500/70 border border-rose-500/40';
      return 'bg-rose-500 dark:bg-rose-400 border border-rose-600 dark:border-rose-300 shadow-sm shadow-rose-500/10';
    }
  };

  const getCellDetailText = () => {
    if (!hoveredCell) {
      return `Hover over any block in the grid to view precise focal times throughout the week.`;
    }
    const { day, hour, val } = hoveredCell;
    const dayStr = dayNames[day];
    const hourStr = formatHour(hour);
    const activityStr = activeTab === 'productivity' 
      ? `weighted productivity score of ${val}`
      : `delay/overdue score of ${val}`;
    
    return (
      <span className="flex items-center gap-1.5">
        <span className="font-bold text-[var(--text-main)]">{dayStr}s at {hourStr}</span>: {activityStr}
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <h2 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)] mb-2">Productivity Analysis</h2>

      {/* AI Report Card */}
      <div className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-blue-500/20 p-6 rounded-xl flex flex-col items-start relative overflow-hidden">
        <div className="flex items-center gap-3 mb-4 text-blue-400 z-10">
          <Sparkles size={18} />
          <h3 className="text-xs uppercase tracking-widest font-semibold">AI Daily Summary</h3>
        </div>
        <div className="text-sm text-[var(--text-main)] leading-relaxed z-10 relative">
          {loadingReport ? (
             <div className="flex items-center gap-2 text-[var(--text-muted)]">
               <div className="w-4 h-4 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
               Analyzing your history...
             </div>
          ) : (
            report || "No analysis available yet."
          )}
        </div>
        <div className="absolute right-[-50px] top-[-50px] w-48 h-48 bg-blue-500/5 blur-3xl rounded-full"></div>
      </div>

      {/* Priority Heatmap Visualization */}
      <div className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-6 rounded-xl flex flex-col gap-6 relative overflow-hidden">
        {/* Header and Toggles */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-500 mb-1">
              <Activity size={16} />
              <h3 className="text-xs uppercase tracking-widest font-bold">Time Analysis</h3>
            </div>
            <h4 className="text-lg font-bold text-[var(--text-main)]">Weekly Focus & Delay Patterns</h4>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">Priority-weighted matrix highlighting when you complete tasks vs. when tasks drift past deadlines.</p>
          </div>
          
          {/* Action Tabs */}
          <div className="flex bg-[var(--bg-panel)] p-1 rounded-xl self-start sm:self-center border border-[var(--border-subtle)]">
            <button
              onClick={() => setActiveTab('productivity')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                activeTab === 'productivity'
                  ? 'bg-[var(--bg-card)] text-emerald-600 dark:text-emerald-400 shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              🚀 Focus Mode
            </button>
            <button
              onClick={() => setActiveTab('procrastination')}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                activeTab === 'procrastination'
                  ? 'bg-[var(--bg-card)] text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              ⏳ Delay Slump
            </button>
          </div>
        </div>

        {/* Heatmap Grid container with responsive horizontal scroll */}
        <div className="w-full overflow-x-auto pb-4 pt-2 select-none scrollbar-thin">
          <div className="flex flex-col gap-1 min-w-[590px]">
            {/* Hours Labels */}
            <div className="flex pl-10 text-[10px] text-[var(--text-muted)] font-mono mb-2">
              {Array.from({ length: 24 }).map((_, h) => (
                <div key={h} className="w-5 text-center flex-shrink-0">
                  {h % 4 === 0 ? (h === 0 ? '12a' : h === 12 ? '12p' : h > 12 ? `${h - 12}p` : `${h}a`) : ''}
                </div>
              ))}
            </div>

            {/* Grid rows for each day */}
            {dayNames.map((dayName, d) => (
              <div key={d} className="flex items-center gap-1.5">
                {/* Day label */}
                <div className="w-8 text-[11px] font-medium text-[var(--text-muted)] text-right pr-2">
                  {dayName.slice(0, 3)}
                </div>
                {/* 24 Cells */}
                <div className="flex gap-1">
                  {Array.from({ length: 24 }).map((_, h) => {
                    const val = activeTab === 'productivity' ? computedProductivity[d][h] : computedProcrastination[d][h];
                    const isHovered = hoveredCell && hoveredCell.day === d && hoveredCell.hour === h;
                    return (
                      <div
                        key={h}
                        onMouseEnter={() => setHoveredCell({ day: d, hour: h, val })}
                        onMouseLeave={() => setHoveredCell(null)}
                        className={`w-5 h-5 rounded-[4px] transition-all duration-150 cursor-pointer ${getCellClass(val, activeTab)} ${
                          isHovered
                            ? 'ring-2 ring-blue-500 scale-110 z-10 shadow-lg shadow-blue-500/20'
                            : 'hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Tooltip Status Line */}
        <div className="px-4 py-3 bg-[var(--bg-panel)] rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex items-center gap-2">
          <Info size={14} className="text-blue-500 flex-shrink-0" />
          <div className="truncate">{getCellDetailText()}</div>
        </div>

        {/* Dynamic Insights & Legend row */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pt-4 border-t border-[var(--border-subtle)]">
          {/* Color scale Legend */}
          <div className="flex items-center gap-2.5 text-[11px] text-[var(--text-muted)] font-medium">
            <span>Low intensity</span>
            <div className="flex gap-1">
              <div className={`w-3.5 h-3.5 rounded-[3px] ${getCellClass(0, activeTab)}`} />
              <div className={`w-3.5 h-3.5 rounded-[3px] ${getCellClass(2, activeTab)}`} />
              <div className={`w-3.5 h-3.5 rounded-[3px] ${getCellClass(5, activeTab)}`} />
              <div className={`w-3.5 h-3.5 rounded-[3px] ${getCellClass(8, activeTab)}`} />
              <div className={`w-3.5 h-3.5 rounded-[3px] ${getCellClass(12, activeTab)}`} />
            </div>
            <span>High intensity</span>
          </div>

          {/* Demonstration Mode indicator */}
          {isDemoData && (
            <span className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase animate-pulse">
              ✨ Interactive Sample Trends
            </span>
          )}
        </div>

        {/* Custom Textual Analysis Panel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
          <div className="p-4 rounded-xl border border-emerald-500/15 bg-emerald-500/[0.02] flex items-start gap-3">
            <Award className="text-emerald-500 mt-0.5 flex-shrink-0" size={18} />
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Peak Focus Period</h5>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Your highest focus output occurs on <span className="font-semibold text-[var(--text-main)]">{dayNames[insights.peakProdDay]}s around {formatHour(insights.peakProdHour)}</span>.
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl border border-rose-500/15 bg-rose-500/[0.02] flex items-start gap-3">
            <AlertTriangle className="text-rose-500 mt-0.5 flex-shrink-0" size={18} />
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Vulnerable Procrastination Slump</h5>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Delays and overdue milestones peak on <span className="font-semibold text-[var(--text-main)]">{dayNames[insights.peakDelDay]}s around {formatHour(insights.peakDelHour)}</span>.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-6 rounded-xl flex flex-col items-start">
          <div className="flex items-center gap-3 mb-4 opacity-70 text-[var(--text-main)]">
            <CheckCircle size={18} />
            <h3 className="text-xs uppercase tracking-widest font-semibold">Completed Today</h3>
          </div>
          <p className="text-4xl font-light tracking-tight text-[var(--text-main)]">{completedToday}</p>
          <p className={`text-[10px] uppercase tracking-widest mt-4 font-bold ${diffYesterday >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {diffYesterday >= 0 ? '+' : ''}{diffYesterday} vs yesterday
          </p>
        </div>

        <div className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-6 rounded-xl flex flex-col items-start relative overflow-hidden">
          <div className="flex items-center gap-3 mb-4 opacity-70 text-[var(--text-main)] z-10">
            <TrendingUp size={18} />
            <h3 className="text-xs uppercase tracking-widest font-semibold">Completion Rate</h3>
          </div>
          <p className="text-4xl font-light tracking-tight text-[var(--text-main)] z-10">{completionRate}%</p>
          <div className="w-full bg-[var(--border-subtle)] h-1 rounded-full mt-5 overflow-hidden z-10">
            <div className="bg-blue-500 h-full rounded-full" style={{ width: `${completionRate}%` }}></div>
          </div>
          <div className="absolute right-[-20px] top-[-20px] w-32 h-32 bg-blue-500/5 blur-3xl"></div>
        </div>

        <div className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-6 rounded-xl flex flex-col items-start">
          <div className="flex items-center gap-3 mb-4 opacity-70 text-[var(--text-main)]">
            <Clock size={18} />
            <h3 className="text-xs uppercase tracking-widest font-semibold">Total Tasks</h3>
          </div>
          <p className="text-4xl font-light tracking-tight text-[var(--text-main)]">{totalTasks}</p>
          <p className="text-[10px] uppercase tracking-widest mt-4 opacity-50 font-bold text-[var(--text-main)]">Lifetime</p>
        </div>
      </div>
    </div>
  );
}

