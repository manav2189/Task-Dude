import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, boolean } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Unique ID given to the user
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  uiVibe: text('ui_vibe').notNull().default('student'), // student, professional, entrepreneur
  assistantPersona: text('assistant_persona').notNull().default('neutral'), // friendly, neutral, strict
  streak: integer('streak').notNull().default(0),
  xp: integer('xp').notNull().default(0),
  lastActive: timestamp('last_active').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id).notNull(),
  title: text('title').notNull(),
  description: text('description'),
  deadline: timestamp('deadline'),
  expectedTime: integer('expected_time'), // in minutes
  completed: boolean('completed').default(false).notNull(),
  priority: text('priority').notNull().default('medium'), // ai assigned priority
  createdAt: timestamp('created_at').defaultNow(),
  completedAt: timestamp('completed_at'),
});

export const friends = pgTable('friends', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id).notNull(),
  friendId: integer('friend_id').references(() => users.id).notNull(),
  status: text('status').notNull().default('pending'), // pending, accepted
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  tasks: many(tasks),
  friends: many(friends, { relationName: 'friends' }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  author: one(users, { fields: [tasks.userId], references: [users.id] }),
}));

export const friendsRelations = relations(friends, ({ one }) => ({
  user: one(users, { fields: [friends.userId], references: [users.id], relationName: 'friends' }),
  friend: one(users, { fields: [friends.friendId], references: [users.id] }),
}));
