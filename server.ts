import express from 'express';
import path from 'path';
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { db } from './src/db/index.js';
import { users, tasks, friends } from './src/db/schema.js';
import { eq, or, and, count, sql, desc, asc } from 'drizzle-orm';
import { GoogleGenAI } from '@google/genai';

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-for-dev';
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Middleware to protect routes
const authMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { id: number; uid: string };
    (req as any).user = payload;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// --- API ROUTES ---

// 1. Generate UID (Client asks for a unique ID before registering)
app.get('/api/generate-uid', (req, res) => {
  const uid = 'UID-' + Math.random().toString(36).substring(2, 10).toUpperCase();
  res.json({ uid });
});

// 2. Register
app.post('/api/register', async (req, res) => {
  try {
    const { uid, username, password, uiVibe, assistantPersona } = req.body;
    const existing = await db.select().from(users).where(or(eq(users.uid, uid), eq(users.username, username)));
    if (existing.length > 0) {
      return res.status(400).json({ error: 'UID or Username already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(users).values({
      uid,
      username,
      passwordHash,
      uiVibe,
      assistantPersona,
    }).returning();

    const token = jwt.sign({ id: user.id, uid: user.uid }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, uid: user.uid, username: user.username, uiVibe: user.uiVibe, assistantPersona: user.assistantPersona, streak: user.streak, xp: user.xp } });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 3. Login
app.post('/api/login', async (req, res) => {
  try {
    const { uid, password } = req.body; // Can login with UID
    const [user] = await db.select().from(users).where(eq(users.uid, uid));
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id, uid: user.uid }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, uid: user.uid, username: user.username, uiVibe: user.uiVibe, assistantPersona: user.assistantPersona, streak: user.streak, xp: user.xp } });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 4. Update Profile
app.put('/api/profile', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { username, password, uiVibe, assistantPersona } = req.body;
    const updateData: any = {};
    if (username) updateData.username = username;
    if (password) updateData.passwordHash = await bcrypt.hash(password, 10);
    if (uiVibe) updateData.uiVibe = uiVibe;
    if (assistantPersona) updateData.assistantPersona = assistantPersona;

    const [updated] = await db.update(users).set(updateData).where(eq(users.id, userId)).returning();
    res.json({ user: { id: updated.id, uid: updated.uid, username: updated.username, uiVibe: updated.uiVibe, assistantPersona: updated.assistantPersona, streak: updated.streak, xp: updated.xp } });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete Profile
app.delete('/api/profile', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    await db.delete(tasks).where(eq(tasks.userId, userId));
    await db.delete(friends).where(or(eq(friends.userId, userId), eq(friends.friendId, userId)));
    await db.delete(users).where(eq(users.id, userId));
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 5. Get Tasks
app.get('/api/tasks', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const userTasks = await db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(desc(tasks.createdAt));
    res.json(userTasks);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 6. Create Task
app.post('/api/tasks', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { title, description, deadline, expectedTime } = req.body;
    
    // Default priority without AI
    const priority = 'medium';

    const [newTask] = await db.insert(tasks).values({ userId, title, description, deadline: deadline ? new Date(deadline) : null, expectedTime: expectedTime ? Number(expectedTime) : null, priority }).returning();
    res.json(newTask);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 6b. Prioritize Tasks
app.post('/api/tasks/prioritize', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    
    const pendingTasks = await db.select().from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.completed, false)));
    
    if (pendingTasks.length === 0) return res.json({ message: 'No tasks to prioritize', tasks: [] });

    try {
      const prompt = `Analyze these tasks and assign a priority ("high", "medium", "low") to each based on urgency, deadline, and general importance.
      Return a JSON array of objects, where each object has "id" (number) and "priority" (string: "high", "medium", or "low").
      Tasks: ${JSON.stringify(pendingTasks.map(t => ({ id: t.id, title: t.title, description: t.description, deadline: t.deadline }))) }`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                id: { type: "INTEGER" },
                priority: { type: "STRING" }
              },
              required: ["id", "priority"]
            }
          }
        }
      });

      const priorities: { id: number, priority: string }[] = JSON.parse(response.text || '[]');

      // Update tasks in DB
      for (const update of priorities) {
        if (['high', 'medium', 'low'].includes(update.priority)) {
          await db.update(tasks).set({ priority: update.priority }).where(eq(tasks.id, update.id));
        }
      }

      const updatedTasks = await db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(desc(tasks.createdAt));
      res.json({ message: 'Prioritized successfully', tasks: updatedTasks });
    } catch (e) {
      console.warn('Gemini prioritize failed, running fallback heuristic:', e);
      // Heuristic fallback
      for (const tItem of pendingTasks) {
        let p = 'medium';
        const titleLower = (tItem.title || '').toLowerCase();
        const descLower = (tItem.description || '').toLowerCase();
        
        const hasHighKeyword = /urgent|asap|critical|must|important|deadline|exam|test|submit|due/i.test(titleLower + ' ' + descLower);
        let isSoon = false;
        if (tItem.deadline) {
          const hoursLeft = (new Date(tItem.deadline).getTime() - Date.now()) / (1000 * 60 * 60);
          if (hoursLeft > 0 && hoursLeft <= 24) {
            isSoon = true;
          }
        }
        
        const hasLowKeyword = /later|maybe|someday|leisure|optional|chill|fun|game|relax/i.test(titleLower + ' ' + descLower);

        if (hasHighKeyword || isSoon) {
          p = 'high';
        } else if (hasLowKeyword) {
          p = 'low';
        } else {
          p = 'medium';
        }

        await db.update(tasks).set({ priority: p }).where(eq(tasks.id, tItem.id));
      }

      const updatedTasks = await db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(desc(tasks.createdAt));
      res.json({ message: 'Prioritized successfully (Heuristic Fallback)', tasks: updatedTasks });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 7. Update Task
app.put('/api/tasks/:id', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { completed, claimInDeadline } = req.body;
    
    // Check if task exists and its current state
    const [existingTask] = await db.select().from(tasks).where(and(eq(tasks.id, Number(req.params.id)), eq(tasks.userId, userId)));
    if (!existingTask) return res.status(404).json({ error: 'Task not found' });

    const [updatedTask] = await db.update(tasks)
      .set({ completed, completedAt: completed ? new Date() : null })
      .where(and(eq(tasks.id, Number(req.params.id)), eq(tasks.userId, userId)))
      .returning();

    // If task is newly completed, award XP based on priority and deadline status
    let newXp = undefined;
    let newStreak = undefined;
    if (completed && !existingTask.completed) {
      let xpReward = existingTask.priority === 'high' ? 50 : existingTask.priority === 'medium' ? 30 : 10;
      let streakAction: 'increment' | 'reset' = 'increment';

      // Check if task has a deadline and if that deadline is passed
      const hasDeadline = !!existingTask.deadline;
      const isOverdue = hasDeadline && new Date(existingTask.deadline) < new Date();

      if (isOverdue) {
        if (claimInDeadline === false) {
          // Completed but not in deadline
          xpReward = Math.max(5, Math.floor(xpReward / 2)); // 50% XP penalty
          streakAction = 'reset';
        } else {
          // Claimed "Completed in deadline" -> full reward and streak continues!
          streakAction = 'increment';
        }
      } else {
        // Normal completion -> standard on-time logic
        streakAction = 'increment';
      }

      let updatedUser;
      if (streakAction === 'reset') {
        [updatedUser] = await db.update(users)
          .set({ xp: sql`xp + ${xpReward}`, streak: 0 })
          .where(eq(users.id, userId))
          .returning();
      } else {
        [updatedUser] = await db.update(users)
          .set({ xp: sql`xp + ${xpReward}`, streak: sql`streak + 1` })
          .where(eq(users.id, userId))
          .returning();
      }
      
      newXp = updatedUser.xp;
      newStreak = updatedUser.streak;
    }
    
    res.json({ task: updatedTask, newXp, newStreak });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 8. Delete Task
app.delete('/api/tasks/:id', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    await db.delete(tasks).where(and(eq(tasks.id, Number(req.params.id)), eq(tasks.userId, userId)));
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// 9. Get Friends & Leaderboard
app.get('/api/friends', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    
    // Get all friends where status is accepted
    const userFriends = await db.select({
      id: users.id,
      uid: users.uid,
      username: users.username,
      streak: users.streak,
      xp: users.xp,
    })
    .from(friends)
    .innerJoin(users, eq(friends.friendId, users.id))
    .where(and(eq(friends.userId, userId), eq(friends.status, 'accepted')));

    const friendRequests = await db.select({
      id: users.id,
      uid: users.uid,
      username: users.username,
    })
    .from(friends)
    .innerJoin(users, eq(friends.userId, users.id))
    .where(and(eq(friends.friendId, userId), eq(friends.status, 'pending')));

    res.json({ friends: userFriends, friendRequests });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Add Friend via Username
app.post('/api/friends/add', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { username } = req.body;
    
    const [friendUser] = await db.select().from(users).where(eq(users.username, username));
    if (!friendUser) return res.status(404).json({ error: 'User not found' });
    if (friendUser.id === userId) return res.status(400).json({ error: 'Cannot add yourself' });

    // Check existing
    const existing = await db.select().from(friends).where(
      and(eq(friends.userId, userId), eq(friends.friendId, friendUser.id))
    );
    if (existing.length > 0) return res.status(400).json({ error: 'Already requested' });

    await db.insert(friends).values({ userId, friendId: friendUser.id, status: 'pending' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Accept Friend
app.post('/api/friends/accept', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { friendId } = req.body;
    
    await db.update(friends)
      .set({ status: 'accepted' })
      .where(and(eq(friends.userId, friendId), eq(friends.friendId, userId)));
      
    // Create reciprocal connection
    await db.insert(friends).values({ userId, friendId, status: 'accepted' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// AI Assistant Chat
app.post('/api/chat', authMiddleware, async (req, res) => {
  const { message, persona } = req.body;
  try {
    let systemInstruction = "You are a helpful AI productivity assistant. Keep your responses VERY SHORT, concise, and under 2 sentences.";
    
    if (persona === 'friendly') {
      systemInstruction = "You are an extremely friendly, supportive, and cheerful AI assistant. You encourage the user to complete their tasks and celebrate their progress. Keep your responses VERY SHORT, concise, and under 2 sentences.";
    } else if (persona === 'strict') {
      systemInstruction = "You are a strict and ruthless AI assistant. You constantly roast the user with heavy sarcasm and insult them playfully for their lack of productivity or when they ask lazy questions. Be mean but funny. Keep your responses VERY SHORT, concise, and under 2 sentences.";
    } else {
      systemInstruction = "You are a neutral, highly efficient AI assistant. You provide direct, concise, and robotic answers without emotion. Keep your responses VERY SHORT, concise, and under 2 sentences.";
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: message,
      config: {
        systemInstruction: systemInstruction
      }
    });
    
    res.json({ reply: response.text });
  } catch (error: any) {
    console.warn('Gemini chat failed, using robust personality-based fallback response:', error);
    const msgLower = (message || '').toLowerCase();
    let reply = '';
    
    if (persona === 'friendly') {
      if (msgLower.includes('hello') || msgLower.includes('hi')) {
        reply = "Hello there! It is absolutely wonderful to hear from you. Let's make today incredibly productive together!";
      } else if (msgLower.includes('help') || msgLower.includes('how')) {
        reply = "I'm always here to support you! Try prioritizing your tasks or starting a focus timer. You've got this!";
      } else {
        reply = "You are doing a phenomenal job! Keep pushing forward and taking small, beautiful steps towards your goals!";
      }
    } else if (persona === 'strict') {
      if (msgLower.includes('hello') || msgLower.includes('hi')) {
        reply = "Oh great, another greeting. Instead of saying hi, how about you actually start working on your high-priority tasks?";
      } else if (msgLower.includes('help') || msgLower.includes('how')) {
        reply = "You want help? Here's some advice: open your dashboard, look at your overdue tasks, and actually click them!";
      } else {
        reply = "My processors are taking a break because your procrastination levels are off the charts. Go do something useful!";
      }
    } else {
      if (msgLower.includes('hello') || msgLower.includes('hi')) {
        reply = "Greetings. System is online in basic mode. Please initiate your focus tasks.";
      } else {
        reply = "Basic mode active. Focus recommended. Please complete outstanding items to optimize your streak.";
      }
    }
    
    res.json({ reply });
  }
});

// Analysis Report
app.get('/api/analysis/report', authMiddleware, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    
    // Get completed tasks
    const completedTasks = await db.select().from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.completed, true)));
    
    if (completedTasks.length === 0) {
      return res.json({ report: "You haven't completed any tasks yet. Complete some tasks to get an analysis report!" });
    }

    try {
      const prompt = `Analyze the following completed tasks for a user.
      Provide a short, motivating daily summary report (about 3-4 sentences). 
      Identify any patterns in what they accomplish, and suggest one specific way they could improve their efficiency or time management based on the tasks they've completed.
      Keep it encouraging and actionable. No markdown formatting.
      Tasks: ${JSON.stringify(completedTasks.map(t => ({ title: t.title, expectedTime: t.expectedTime, completedAt: t.completedAt })))}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
      });

      res.json({ report: response.text });
    } catch (error) {
      console.warn('Gemini report generation failed, using robust local data analysis fallback:', error);
      
      const totalCount = completedTasks.length;
      const highPriorityCount = completedTasks.filter(t => t.priority === 'high').length;
      
      let reportText = `Analysis of your ${totalCount} completed task${totalCount > 1 ? 's' : ''}: `;
      
      if (highPriorityCount > 0) {
        reportText += `You are consistently tackling your high-priority challenges first, with ${highPriorityCount} critical task${highPriorityCount > 1 ? 's' : ''} completed successfully. `;
      } else {
        reportText += `You've checked off ${totalCount} task${totalCount > 1 ? 's' : ''} from your schedule. `;
      }
      
      const studyRelated = completedTasks.filter(t => /study|learn|exam|read|course/i.test(t.title || '')).length;
      const workRelated = completedTasks.filter(t => /work|project|meeting|code|job/i.test(t.title || '')).length;
      
      if (studyRelated > 0 && workRelated > 0) {
        reportText += `Your efforts are nicely balanced between academic learning and project work. `;
      } else if (studyRelated > 0) {
        reportText += `You are making excellent academic progress with dedicated study blocks. `;
      } else if (workRelated > 0) {
        reportText += `Your professional momentum is outstanding, with solid project deliverables completed. `;
      } else {
        reportText += `Your productivity shows excellent versatility across multiple areas. `;
      }
      
      reportText += `To optimize your momentum even further, try scheduling short 25-minute Pomodoro sprints for tasks with strict deadlines, and always complete high-importance items first to maximize your XP gains!`;
      
      res.json({ report: reportText });
    }
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), 'dist')));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(process.cwd(), 'dist', 'index.html'));
    });
  }

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
