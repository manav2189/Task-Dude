import React, { useState, useEffect } from 'react';
import { Friend } from '../types';
import { UserPlus, Flame, Trophy } from 'lucide-react';

export default function Friends({ token, vibe }: { token: string, vibe: string }) {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<Friend[]>([]);
  const [addUsername, setAddUsername] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetchFriends();
  }, []);

  const fetchFriends = async () => {
    try {
      const res = await fetch('/api/friends', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setFriends(data.friends || []);
      setRequests(data.friendRequests || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/friends/add', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ username: addUsername })
      });
      const data = await res.json();
      if (res.ok) {
        setMsg('Friend request sent!');
        setAddUsername('');
      } else {
        setMsg(data.error);
      }
    } catch (e) {
      setMsg('Error adding friend');
    }
  };

  const acceptRequest = async (id: number) => {
    try {
      await fetch('/api/friends/accept', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ friendId: id })
      });
      fetchFriends();
    } catch (e) {
      console.error(e);
    }
  };


  // Sort friends by xp for leaderboard
  const leaderboard = [...friends].sort((a, b) => b.xp - a.xp);

  return (
    <div className="grid grid-cols-12 gap-8">
      <section className="col-span-12 md:col-span-8 flex flex-col gap-6">
        <h2 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Connections</h2>
        
        <div className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-6 rounded-xl">
          <h3 className="text-sm font-semibold mb-4 text-[var(--text-main)]">Add Friend</h3>
          <form onSubmit={handleAddFriend} className="flex gap-3">
            <input 
              type="text" 
              value={addUsername}
              onChange={(e) => setAddUsername(e.target.value)}
              placeholder="Enter Friend's Username"
              className="flex-1 bg-[var(--bg-panel)] border border-[var(--border-subtle)] text-[var(--text-main)] px-4 py-2.5 rounded-lg outline-none focus:border-[var(--border-subtle)] transition-all placeholder-gray-600"
            />
            <button type="submit" className="px-6 py-2.5 rounded-lg font-bold text-xs uppercase tracking-widest bg-[var(--text-main)] text-[var(--bg-base)] hover:opacity-80 transition-colors">
              Add
            </button>
          </form>
          {msg && <p className="mt-3 text-xs uppercase tracking-widest text-[var(--text-muted)]">{msg}</p>}
        </div>

        {requests.length > 0 && (
          <div className="flex flex-col gap-3 mt-4">
            <h3 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Pending Requests</h3>
            {requests.map(req => (
              <div key={req.id} className="bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)] border border-[var(--border-subtle)] p-4 rounded-xl flex items-center justify-between">
                <span className="font-medium text-[var(--text-main)]">{req.username}</span>
                <button onClick={() => acceptRequest(req.id)} className="px-4 py-1.5 bg-blue-600/20 text-blue-400 border border-blue-500/30 text-xs font-bold uppercase tracking-widest rounded-lg hover:bg-blue-600/30 transition-colors">
                  Accept
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="col-span-12 md:col-span-4 flex flex-col gap-4 md:border-l md:border-[var(--border-subtle)] md:pl-6">
        <h2 className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Competition <span className="text-[var(--text-main)]">/ Leaderboard</span></h2>
        
        <div className="flex flex-col gap-3 mt-2">
          {leaderboard.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] uppercase tracking-widest">No friends yet.</p>
          ) : (
            leaderboard.map((friend, index) => (
              <div key={friend.id} className={`flex items-center justify-between p-4 rounded-lg ${index === 0 ? 'bg-[var(--border-subtle)] border border-[var(--border-subtle)] scale-105 shadow-xl my-2' : 'bg-[var(--border-subtle)] border border-[var(--border-subtle)]'}`}>
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold ${index === 0 ? 'bg-amber-500 text-black' : 'bg-[var(--bg-panel)] text-[var(--text-main)]'}`}>
                    #{index + 1}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-main)]">{friend.username}</p>
                    <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-widest">{friend.xp || 0} XP</p>
                  </div>
                </div>
                <div className="text-xs font-mono text-orange-400 flex items-center gap-1">
                  {friend.streak} <Flame size={12} />
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
