import { describe, it, expect } from 'vitest';
import raw from '../src/data/journal-data.json';
import { parseJournal } from '../src/lib/schema';

const clone = () => JSON.parse(JSON.stringify(raw));

describe('JournalSchema', () => {
  it('accepts the sample data', () => {
    expect(parseJournal(clone()).stats.tests_passed).toBe(41);
  });
  it('rejects unknown keys anywhere', () => {
    const a = clone(); a.secret = 'x';
    expect(() => parseJournal(a)).toThrow();
    const b = clone(); b.plans[0].path = '/tmp/x';
    expect(() => parseJournal(b)).toThrow();
  });
  it('rejects bad enums and out-of-range numbers', () => {
    const a = clone(); a.plans[0].status = 'weird';
    expect(() => parseJournal(a)).toThrow();
    const b = clone(); b.activity[0].commits = 9999;
    expect(() => parseJournal(b)).toThrow();
  });
});
