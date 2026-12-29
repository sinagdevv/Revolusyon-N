import { readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The production bundler refuses a source file that is not valid UTF-8, while typecheck and vitest quietly accept it. */
const walk = (d: string): string[] => readdirSync(d).flatMap(n => { const p = `${d}/${n}`; return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css|json)$/.test(n) ? [p] : []; });
describe('source files', () => it('are all valid UTF-8', () => { const bad = walk('src').filter(f => { try { new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(f)); return false; } catch { return true; } }); expect(bad).toEqual([]); }));
