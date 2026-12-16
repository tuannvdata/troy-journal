import { describe, it, expect } from 'vitest';
import { pickPosts } from '../src/lib/posts';

const e = (id: string, date: string) => ({ id, data: { title: id, date: new Date(date), tag: 'Plan 1', summary: 's' } });

describe('pickPosts', () => {
  const entries = [e('a.vi', '2026-12-16'), e('a.en', '2026-12-16'), e('b.vi', '2026-12-17')];
  it('prefers the requested language', () => {
    const vi = pickPosts(entries, 'vi');
    expect(vi.map(p => p.id)).toEqual(['b.vi', 'a.vi']);
    expect(vi.every(p => p.translated)).toBe(true);
  });
  it('falls back to the other language and flags it', () => {   // Review Focus #5
    const en = pickPosts(entries, 'en');
    expect(en.map(p => [p.slug, p.lang, p.translated])).toEqual([['b', 'vi', false], ['a', 'en', true]]);
  });
});
