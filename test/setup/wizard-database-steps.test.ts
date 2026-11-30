import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { ALL_STEPS } from '../../src/lib/buyer-wizard';
import { STEP_KEYS } from '../../src/lib/seller-wizard';
import { WIZARD_QS } from '../../src/lib/advisor-firm';

const migrations = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).sort();
const sql = migrations.map(f => readFileSync(`drizzle/migrations/${f}`, 'utf8')).filter(s => /CREATE OR REPLACE FUNCTION public\.keep_profile_setup_reached\(\)/i.test(s)).at(-1);
if (!sql) throw new Error('Missing wizard progress migration');
const lists = [...sql.matchAll(/keys := ARRAY\[([^\]]+)\]/g)].map(m => [...(m[1] ?? '').matchAll(/'([^']+)'/g)].map(k => k[1] ?? ''));

describe('wizard keys match the latest database migration exactly', () => {
  it('buyer includes listing immediately before review', () => {
    expect(lists[0]).toEqual(ALL_STEPS.map(s => s.id));
    expect(lists[0]?.slice(-2)).toEqual(['listing', 'review']);
  });
  it('seller includes every savable key, with no extra keys', () => { expect(lists[1]).toEqual([...STEP_KEYS]); });
  it('advisor includes every savable key, with no extra keys', () => { expect(lists[2]).toEqual([...WIZARD_QS, 'review']); });
});

// Exercises the actual trigger using isolated temporary tables, never existing profiles.
describe.skipIf(!process.env['PGHOST'])('live database progress guard', () => {
  for (const table of ['investors', 'startups', 'advisor_firms']) {
    it(`${table}: unknown keys keep progress and still save descriptions`, () => {
      const result = execFileSync('psql', ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', `
        BEGIN;
        CREATE TEMP TABLE ${table} (setup_reached text, description text);
        CREATE TRIGGER test_progress BEFORE UPDATE OF setup_reached ON ${table}
        FOR EACH ROW EXECUTE FUNCTION public.keep_profile_setup_reached();
        INSERT INTO ${table} VALUES ('review', 'Before');
        UPDATE ${table} SET setup_reached='future_unknown_step', description='Saved despite unknown step';
        SELECT setup_reached || '|' || description FROM ${table};
        UPDATE ${table} SET setup_reached='name', description='Saved despite earlier step';
        SELECT setup_reached || '|' || description FROM ${table};
        ROLLBACK;`], { encoding: 'utf8' });
      expect(result.trim().split('\n')).toEqual(['review|Saved despite unknown step', 'review|Saved despite earlier step']);
    });
  }
  it('the installed function has the same three step lists as the migration', () => {
    const installed = execFileSync('psql', ['-X', '-qAt', '-c', "select pg_get_functiondef('public.keep_profile_setup_reached()'::regprocedure)"], { encoding: 'utf8' });
    const actual = [...installed.matchAll(/keys := ARRAY\[([^\]]+)\]/g)].map(m => [...(m[1] ?? '').matchAll(/'([^']+)'/g)].map(k => k[1] ?? ''));
    expect(actual).toEqual(lists);
  });
});