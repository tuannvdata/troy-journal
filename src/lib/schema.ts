import { z } from 'zod';
import raw from '../data/journal-data.json';

const Str = z.string().max(120);
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Int = (min: number, max: number) => z.number().int().min(min).max(max);

export const JournalSchema = z.object({
  version: z.literal(1),
  updated_at: z.string().datetime(),
  started_at: Day,
  plans: z.array(z.object({
    n: Int(1, 20), name_vi: Str, name_en: Str, status: z.enum(['done', 'active', 'todo']),
  }).strict()).max(20),
  stats: z.object({
    plans_done: Int(0, 20), plans_total: Int(0, 20),
    tests_passed: Int(0, 100000), tests_total: Int(0, 100000),
    modules: Int(0, 1000), days: Int(0, 10000),
    history: z.object({
      tests_passed: z.array(Int(0, 100000)).max(30),
      modules: z.array(Int(0, 1000)).max(30),
    }).strict(),
  }).strict(),
  milestones: z.array(z.object({
    date: Day, kind: z.enum(['plan_done', 'spec_approved', 'review_fixed', 'tests_changed', 'design_locked']),
    text_vi: Str, text_en: Str,
  }).strict()).max(50),
  activity: z.array(z.object({ date: Day, commits: Int(0, 500) }).strict()).max(371),
  tests_history: z.array(z.object({ date: Day, passed: Int(0, 100000), total: Int(0, 100000) }).strict()).max(60),
}).strict();

export type Journal = z.infer<typeof JournalSchema>;

export function parseJournal(input: unknown): Journal {
  return JournalSchema.parse(input);
}

export const journal: Journal = parseJournal(raw);
