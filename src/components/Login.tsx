import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, Target, Flame, Briefcase, GraduationCap, Zap, ArrowRight, ArrowLeft } from 'lucide-react';

export default function Login({ onLogin }: { onLogin: (token: string, user: User) => void }) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [step, setStep] = useState(1);
  const [uid, setUid] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [uiVibe, setUiVibe] = useState('student');
  const [assistantPersona, setAssistantPersona] = useState('friendly');
  const [generatedUid, setGeneratedUid] = useState('');
  const [error, setError] = useState('');

  const generateUid = async () => {
    try {
      const res = await fetch('/api/generate-uid');
      const data = await res.json();
      setGeneratedUid(data.uid);
      setUid(data.uid);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (isRegistering && step === 4 && !generatedUid) {
      generateUid();
    }
  }, [isRegistering, step]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    
    if (isRegistering && step < 4) {
      if (step === 1 && (!username || !password)) {
        setError('Please enter username and password');
        return;
      }
      setStep(step + 1);
      return;
    }

    const url = isRegistering ? '/api/register' : '/api/login';
    const body = isRegistering 
      ? { uid, username, password, uiVibe, assistantPersona }
      : { uid, password };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong');
      }
      onLogin(data.token, data.user);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
    else setIsRegistering(false);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] flex flex-col items-center justify-center p-4 font-sans text-[var(--text-main)] theme-student">
      
      <AnimatePresence mode="wait">
        {!isRegistering ? (
          <motion.div 
            key="login"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] max-w-md w-full rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="p-8">
              <h2 className="text-2xl font-medium tracking-tight text-center text-[var(--text-main)] mb-6">Welcome Back</h2>
              {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm mb-4">{error}</div>}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs uppercase tracking-[0.1em] text-[var(--text-muted)] mb-1.5">UID</label>
                  <input 
                    type="text" required value={uid} onChange={(e) => setUid(e.target.value)}
                    className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-2.5 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-gray-600"
                    placeholder="e.g. UID-XYZ123"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.1em] text-[var(--text-muted)] mb-1.5">Password</label>
                  <input 
                    type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-2.5 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-gray-600"
                    placeholder="••••••••"
                  />
                </div>
                <button type="submit" className="w-full bg-[var(--text-main)] text-[var(--bg-base)] py-3 rounded-xl font-bold tracking-wide hover:opacity-80 transition-colors mt-6">
                  Log In
                </button>
              </form>

              <div className="mt-6 text-center">
                <button onClick={() => setIsRegistering(true)} className="text-[var(--text-muted)] hover:text-[var(--text-main)] text-sm font-medium transition-colors">
                  Don't have an account? Create one
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="register"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-2xl"
          >
            {/* Header for Reg */}
            <div className="flex items-center justify-between mb-8">
              <button onClick={handleBack} className="flex items-center gap-2 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors bg-[var(--border-subtle)] px-4 py-2 rounded-lg border border-[var(--border-subtle)]">
                <ArrowLeft size={16} /> Back
              </button>
              <div className="flex gap-2">
                {[1,2,3,4].map(s => (
                  <div key={s} className={`h-1.5 rounded-full w-12 ${step >= s ? 'bg-blue-500' : 'bg-[var(--border-subtle)]'}`} />
                ))}
              </div>
            </div>

            {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm mb-6 text-center">{error}</div>}

            {step === 1 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] rounded-2xl p-8 max-w-md mx-auto">
                <h2 className="text-2xl font-medium tracking-tight text-[var(--text-main)] mb-6">Create your profile</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-[0.1em] text-[var(--text-muted)] mb-1.5">Username (Visible to friends)</label>
                    <input 
                      type="text" required value={username} onChange={(e) => setUsername(e.target.value)}
                      className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-2.5 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-gray-600"
                      placeholder="Choose a cool username"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-[0.1em] text-[var(--text-muted)] mb-1.5">Password</label>
                    <input 
                      type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-2.5 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all placeholder-gray-600"
                      placeholder="••••••••"
                    />
                  </div>
                  <button onClick={handleSubmit} className="w-full bg-[var(--text-main)] text-[var(--bg-base)] py-3 rounded-xl font-bold tracking-wide hover:opacity-80 transition-colors mt-6 flex items-center justify-center gap-2">
                    Next <ArrowRight size={16} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <div className="text-center mb-8">
                  <h2 className="text-3xl font-medium tracking-tight text-[var(--text-main)] mb-2">Welcome, {username || 'friend'}</h2>
                  <p className="text-[var(--text-muted)]">Choose how Task Dude should work for you. You can change this anytime.</p>
                </div>
                
                <div className="grid grid-cols-1 gap-4 max-w-xl mx-auto">
                  <VibeCard 
                    title="Student" icon={<GraduationCap className="text-blue-400" />} 
                    desc="Built for academic focus. Track assignments, build study streaks, and challenge classmates."
                    tags={['#Student']}
                    features={['🔥 Daily streak tracking', '🏆 Badges & achievements', '⚔️ Friend challenge duels', '📊 XP & rank progression']}
                    selected={uiVibe === 'student'} onClick={() => setUiVibe('student')}
                  />
                  <VibeCard 
                    title="Professional" icon={<Briefcase className="text-emerald-400" />} 
                    desc="Minimalist and data-driven. Contribution grids, consistency scores, and career milestones."
                    tags={['#Professional']}
                    features={['📈 Consistency grid', '🏛️ Career milestones', '📋 Weekly reports', '📊 Rank progression']}
                    selected={uiVibe === 'professional'} onClick={() => setUiVibe('professional')}
                  />
                  <VibeCard 
                    title="Entrepreneur" icon={<Zap className="text-amber-400" />} 
                    desc="Execution-focused. Monitor productivity yield, track growth capital, and move fast."
                    tags={['#Entrepreneur']}
                    features={['⚡ Yield streak tracking', '💡 Execution velocity', '📊 Growth analytics', '🚀 Rank progression']}
                    selected={uiVibe === 'entrepreneur'} onClick={() => setUiVibe('entrepreneur')}
                  />
                </div>
                
                <div className="flex justify-center mt-8">
                  <button onClick={handleSubmit} className="bg-blue-600 text-[var(--text-main)] px-8 py-3 rounded-xl font-bold tracking-wide hover:bg-blue-500 transition-colors flex items-center gap-2">
                    Next: Choose Your Assistant <ArrowRight size={16} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <div className="text-center mb-8">
                  <h2 className="text-3xl font-medium tracking-tight text-[var(--text-main)] mb-2">How should your assistant talk to you?</h2>
                  <p className="text-[var(--text-muted)]">Your robot companion will guide you through every task. Pick its personality.</p>
                </div>
                
                <div className="grid grid-cols-1 gap-4 max-w-xl mx-auto">
                  <PersonaCard 
                    title="Friendly & Supportive" isRecommended={true} icon={<Bot className="text-green-400" />}
                    desc="Your biggest cheerleader. Celebrates every win, encourages you when things go wrong, and keeps the energy positive."
                    quote="Amazing work finishing that early! You're absolutely crushing it today 🎉"
                    tags={['Encouraging', 'Warm', 'Celebratory']}
                    selected={assistantPersona === 'friendly'} onClick={() => setAssistantPersona('friendly')}
                  />
                  <PersonaCard 
                    title="Neutral AI" icon={<Bot className="text-blue-400" />}
                    desc="Pure signal, no noise. Data-driven analysis, efficiency reports, and objective task feedback. No hand-holding."
                    quote="Task complete. Duration delta: -12 minutes. Efficiency index: 1.18. Recommend next task."
                    tags={['Analytical', 'Precise', 'No-fluff']}
                    selected={assistantPersona === 'neutral'} onClick={() => setAssistantPersona('neutral')}
                  />
                  <PersonaCard 
                    title="Strict & Ruthless" isBrutal={true} icon={<Bot className="text-red-500" />}
                    desc="Constant roasts. Zero sympathy. It will call out your excuses and drag you to your goals. Not for the faint-hearted."
                    quote="Finished in 2 hours? That took you TWICE as long as planned. Absolutely embarrassing. Fix that."
                    tags={['Sarcastic', 'Roasts', 'Ruthless']}
                    selected={assistantPersona === 'strict'} onClick={() => setAssistantPersona('strict')}
                  />
                </div>
                
                <div className="flex justify-center mt-8">
                  <button onClick={handleSubmit} className="bg-blue-600 text-[var(--text-main)] px-8 py-3 rounded-xl font-bold tracking-wide hover:bg-blue-500 transition-colors flex items-center gap-2">
                    Final Step <ArrowRight size={16} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] rounded-2xl p-8 max-w-md mx-auto text-center">
                <Target className="w-16 h-16 text-blue-500 mx-auto mb-6" />
                <h2 className="text-2xl font-medium tracking-tight text-[var(--text-main)] mb-2">You're all set!</h2>
                <p className="text-[var(--text-muted)] mb-8">Save your login ID below. You will need it to log in on other devices.</p>

                {generatedUid ? (
                  <div className="bg-blue-500/10 border border-blue-500/20 text-blue-200 p-6 rounded-xl mb-8 shadow-sm">
                    <p className="text-xs uppercase tracking-widest text-blue-400 mb-3 font-semibold">Your Unique Login ID</p>
                    <code className="text-2xl font-bold font-mono block mb-4 text-[var(--text-main)]">{generatedUid}</code>
                    <button 
                      onClick={() => navigator.clipboard.writeText(generatedUid)}
                      className="text-blue-400 hover:text-blue-300 text-sm font-semibold bg-[var(--border-subtle)] border border-[var(--border-subtle)] px-6 py-2.5 rounded-lg shadow-sm transition-all"
                    >
                      Copy to Clipboard
                    </button>
                    <p className="text-[11px] mt-4 opacity-80 font-medium text-amber-400">⚠️ Save this! No email recovery is available.</p>
                  </div>
                ) : (
                  <div className="py-12 animate-pulse text-[var(--text-muted)]">Generating ID...</div>
                )}

                <button onClick={handleSubmit} className="w-full bg-[var(--text-main)] text-[var(--bg-base)] py-4 rounded-xl font-bold tracking-wide hover:opacity-80 transition-colors text-lg shadow-xl shadow-blue-500/10">
                  Enter Task Dude
                </button>
              </motion.div>
            )}

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function VibeCard({ title, desc, icon, features, tags, selected, onClick }: any) {
  return (
    <div 
      onClick={onClick}
      className={`p-6 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${selected ? 'border-blue-500 bg-[var(--border-subtle)]' : 'border-[var(--border-subtle)] bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] hover:border-[var(--border-subtle)]'}`}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="p-2 bg-[var(--border-subtle)] rounded-lg">{icon}</div>
        <h3 className="text-xl font-semibold text-[var(--text-main)]">{title}</h3>
      </div>
      <p className="text-[var(--text-muted)] text-sm mb-4 leading-relaxed">{desc}</p>
      
      <div className="space-y-2 mb-4">
        {features.map((f: string, i: number) => (
          <div key={i} className="text-sm text-[var(--text-main)]">{f}</div>
        ))}
      </div>
      
      <div className="flex gap-2">
        {tags.map((t: string, i: number) => (
          <span key={i} className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-400">{t}</span>
        ))}
      </div>
    </div>
  );
}

function PersonaCard({ title, desc, icon, quote, tags, selected, onClick, isRecommended, isBrutal }: any) {
  return (
    <div 
      onClick={onClick}
      className={`p-6 rounded-2xl border-2 cursor-pointer transition-all duration-200 ${selected ? 'border-blue-500 bg-[var(--border-subtle)]' : 'border-[var(--border-subtle)] bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] hover:border-[var(--border-subtle)]'}`}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="p-2 bg-[var(--border-subtle)] rounded-lg">{icon}</div>
        <h3 className="text-xl font-semibold text-[var(--text-main)]">{title}</h3>
        {isRecommended && <span className="ml-auto text-[10px] uppercase font-bold tracking-wider px-2 py-1 bg-green-500/20 text-green-400 rounded-md">★ Recommended</span>}
        {isBrutal && <span className="ml-auto text-[10px] uppercase font-bold tracking-wider px-2 py-1 bg-red-500/20 text-red-500 rounded-md">🔥 Brutal</span>}
      </div>
      <p className="text-[var(--text-muted)] text-sm mb-4 leading-relaxed">{desc}</p>
      
      <div className={`p-4 rounded-xl text-sm italic mb-4 border-l-4 ${isBrutal ? 'bg-red-500/10 border-red-500 text-red-200' : isRecommended ? 'bg-green-500/10 border-green-500 text-green-200' : 'bg-blue-500/10 border-blue-500 text-blue-200'}`}>
        "{quote}"
      </div>
      
      <div className="flex gap-2">
        {tags.map((t: string, i: number) => (
          <span key={i} className="text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--border-subtle)] text-[var(--text-muted)]">{t}</span>
        ))}
      </div>
    </div>
  );
}
