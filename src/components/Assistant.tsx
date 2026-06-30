import React, { useState, useRef, useEffect } from 'react';
import { Bot, Send, Mic, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type Message = { id: string | number; text: string; sender: 'user' | 'ai' };

export default function Assistant({ token, persona, vibe, focusTaskTitle }: { token: string, persona: string, vibe: string, focusTaskTitle?: string | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', text: getInitialGreeting(persona), sender: 'ai' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => {
    // Reset greeting if persona changes
    setMessages([{ id: crypto.randomUUID(), text: getInitialGreeting(persona), sender: 'ai' }]);
  }, [persona]);

  function getInitialGreeting(p: string) {
    if (p === 'friendly') return "Hi there! I'm your assistant! Ready to crush some goals together today? 🌟";
    if (p === 'strict') return "Oh, look who decided to show up. Let's see if you actually get anything done today or just waste time as usual.";
    return "Systems online. Ready to assist with task management.";
  }

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      
      const setVoiceAndSpeak = () => {
        const voices = window.speechSynthesis.getVoices();
        if (persona === 'friendly') {
          const voice = voices.find(v => v.name.includes('Female') || v.name.includes('Samantha') || v.name.includes('Google UK English Female'));
          if (voice) utterance.voice = voice;
          utterance.pitch = 1.2;
          utterance.rate = 1.0;
        } else if (persona === 'strict') {
          const voice = voices.find(v => v.name.includes('Male') || v.name.includes('Alex') || v.name.includes('Daniel') || v.name.includes('Google UK English Male'));
          if (voice) utterance.voice = voice;
          utterance.pitch = 0.8;
          utterance.rate = 1.1;
        }
        window.speechSynthesis.speak(utterance);
      };

      if (window.speechSynthesis.getVoices().length > 0) {
        setVoiceAndSpeak();
      } else {
        window.speechSynthesis.onvoiceschanged = setVoiceAndSpeak;
      }
    }
  };

  // Ensure speech synthesis is ready
  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  // Focus session reaction
  useEffect(() => {
    if (focusTaskTitle) {
      const reaction = persona === 'strict' 
        ? `Focus session started for "${focusTaskTitle}". Don't you dare get distracted.` 
        : persona === 'friendly' 
        ? `Yay! Focusing on "${focusTaskTitle}" for 25 minutes. You got this! 💪` 
        : `Focus mode engaged: ${focusTaskTitle}`;
      
      setMessages(prev => [...prev, { id: crypto.randomUUID(), text: reaction, sender: 'ai' }]);
      speak(reaction);
      setIsOpen(true);
    }
  }, [focusTaskTitle, persona]);

  // Spontaneous AI thoughts and reactions
  useEffect(() => {
    const handleReaction = async (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, taskTitle, choice } = customEvent.detail;
      
      let prompt = '';
      if (event === 'task_added') prompt = `I just added a new task: "${taskTitle}". Acknowledge it briefly in 1 sentence based on your persona.`;
      if (event === 'task_completed') prompt = `I just completed a task: "${taskTitle}". React to it briefly in 1 sentence based on your persona.`;
      if (event === 'task_overdue_warning') {
        prompt = `The user is trying to mark an overdue task "${taskTitle}" as completed. Tell them to be honest with themselves, and warn them that their choice will impact their streak and XP based on your persona (${persona}). Keep it to 1-2 short sentences.`;
      }
      if (event === 'task_completed_late_choice') {
        prompt = `For the overdue task "${taskTitle}", the user chose this option: "${choice}". React to this choice in 1 short sentence based on your persona (${persona}).`;
      }
      
      if (prompt) {
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ message: prompt, persona })
          });
          const data = await res.json();
          if (data.reply) {
            setMessages(prev => [...prev, { id: crypto.randomUUID(), text: data.reply, sender: 'ai' }]);
            speak(data.reply);
            setIsOpen(true);
          }
        } catch (err) {}
      }
    };
    
    window.addEventListener('ai-reaction', handleReaction);

    const interval = setInterval(async () => {
      // 30% chance every 2 minutes
      if (Math.random() < 0.3) {
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ 
              message: `Generate a short, spontaneous 1-sentence remark to check in on the user. Do not mention that you were prompted. It should feel like you just decided to talk to them randomly based on your persona.`, 
              persona 
            })
          });
          const data = await res.json();
          if (data.reply) {
            setMessages(prev => [...prev, { id: crypto.randomUUID(), text: data.reply, sender: 'ai' }]);
            speak(data.reply);
            setIsOpen(true);
          }
        } catch (e) {
          // ignore background errors
        }
      }
    }, 120000); // 2 minutes

    return () => {
      window.removeEventListener('ai-reaction', handleReaction);
      clearInterval(interval);
    };
  }, [token, persona]);

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { id: crypto.randomUUID(), text: userMsg, sender: 'user' }]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: userMsg, persona })
      });
      const data = await res.json();
      setMessages(prev => [...prev, { id: crypto.randomUUID(), text: data.reply, sender: 'ai' }]);
      speak(data.reply);
    } catch (e) {
      const errorMsg = "Network error. Even I can't fix that.";
      setMessages(prev => [...prev, { id: crypto.randomUUID(), text: errorMsg, sender: 'ai' }]);
      speak(errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  const startVoiceCommand = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice recognition not supported in this browser. Try Chrome.");
      return;
    }
    
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      // Optional: automatically send
      // setInput(transcript); 
      // setTimeout(sendMessage, 100);
    };

    recognition.start();
  };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 md:bottom-24 right-4 md:right-8 w-[calc(100vw-32px)] sm:w-80 h-[60vh] sm:h-96 flex flex-col rounded-2xl sm:rounded-br-none shadow-2xl overflow-hidden bg-[var(--bg-panel)] text-[var(--text-main)] border-4 z-50 border-[var(--border-subtle)]"
            style={{ borderColor: persona === 'strict' ? '#ef4444' : persona === 'friendly' ? '#3b82f6' : '#94a3b8' }}
          >
            {/* Header */}
            <div className="p-3 bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border-b border-[var(--border-subtle)] flex items-center justify-between text-[var(--text-main)]">
              <div className="flex flex-col gap-0.5">
                <span className={`text-[9px] font-black uppercase ${persona === 'strict' ? 'text-red-600' : persona === 'friendly' ? 'text-blue-600' : 'text-slate-600'}`}>
                  {persona} Mode
                </span>
                {focusTaskTitle && (
                  <span className="text-[8px] font-bold uppercase text-blue-500 animate-pulse flex items-center gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                    Focusing
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-1 h-1 bg-[var(--text-muted)]/20 rounded-full"></div>
                  <div className="w-1 h-1 bg-[var(--text-muted)]/20 rounded-full"></div>
                </div>
                <button onClick={() => setIsOpen(false)} className="text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[var(--bg-base)]">
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-3 text-xs font-bold leading-tight ${
                    msg.sender === 'user' 
                      ? 'bg-blue-600 text-white rounded-2xl rounded-tr-sm' 
                      : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-main)] rounded-2xl rounded-tl-sm'
                  }`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="max-w-[85%] p-3 bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-main)] rounded-2xl rounded-tl-sm text-xs font-bold">
                    <span className="animate-pulse">...</span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <form onSubmit={sendMessage} className="p-3 bg-[var(--bg-panel)] border-t border-[var(--border-subtle)] flex items-center gap-2">
              <button type="button" onClick={startVoiceCommand} className="w-8 h-8 rounded-full bg-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors" title="Voice command">
                <Mic size={14} />
              </button>
              <input 
                type="text" 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask me anything..."
                className="flex-1 bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] rounded-full outline-none text-xs px-3 py-1.5 focus:border-blue-500 text-[var(--text-main)] placeholder-[var(--text-muted)]"
              />
              <button type="submit" disabled={!input.trim() || isLoading} className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center disabled:opacity-30 transition-colors">
                <Send size={12} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action Button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-20 md:bottom-8 right-4 md:right-8 w-12 h-12 rounded-full flex items-center justify-center shadow-lg border-4 border-[var(--bg-base)] ring-1 z-50 text-[var(--text-main)]"
        style={{ 
          backgroundColor: persona === 'strict' ? '#dc2626' : persona === 'friendly' ? '#2563eb' : '#64748b',
          ringColor: persona === 'strict' ? '#ef4444' : persona === 'friendly' ? '#3b82f6' : '#94a3b8'
        }}
      >
        {isOpen ? <X size={20} /> : <Bot size={20} />}
      </motion.button>
    </>
  );
}
