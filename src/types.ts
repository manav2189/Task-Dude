export type User = {
  id: number;
  uid: string;
  username: string;
  uiVibe: string;
  assistantPersona: string;
  streak: number;
  xp: number;
};

export type Task = {
  id: number;
  title: string;
  description: string | null;
  deadline: string | null;
  expectedTime: number | null;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
  createdAt: string;
  completedAt: string | null;
};

export type Friend = {
  id: number;
  uid: string;
  username: string;
  streak: number;
  xp: number;
};
