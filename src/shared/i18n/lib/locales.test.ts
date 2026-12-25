import { parse } from '@formatjs/icu-messageformat-parser';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const LOCALES_DIR = path.join(ROOT, 'src/shared/i18n/locales');
const LOCALES = ['ru', 'en'] as const;
const NAMESPACES = ['common', 'auth', 'home', 'profile', 'game'] as const;

type Messages = Record<string, string>;

function readMessages(locale: string, namespace: string): Messages {
  const file = path.join(LOCALES_DIR, locale, `${namespace}.json`);
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Messages;
}

function flattenLocale(locale: string): Messages {
  return Object.assign({}, ...NAMESPACES.map((ns) => readMessages(locale, ns)));
}

function collectFiles(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', 'build', 'coverage', '.git'].includes(entry.name)) continue;
      out.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function extractUsedKeys(): Set<string> {
  const srcDir = path.join(ROOT, 'src');
  const files = collectFiles(srcDir, ['.ts', '.tsx']).filter(
    (f) =>
      !f.endsWith('.test.ts') && !f.endsWith('.test.tsx') && !f.endsWith('.stories.tsx') && !f.endsWith('.stories.ts'),
  );

  const keys = new Set<string>();
  const staticRe = /\b(?:t|rich)\(\s*(['"])([a-zA-Z0-9_.-]+)\1/g;
  const keyLiteralRe =
    /(['"])((?:app|common|auth|home|profile|game|online|menu|theme|loading|userMenu)\.[a-zA-Z0-9_.-]+)\1/g;
  const shipNameDynamic = /\b(?:t|rich)\(\s*`game\.ships\.name\$\{/g;

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    for (const m of source.matchAll(staticRe)) {
      keys.add(m[2]);
    }
    for (const m of source.matchAll(keyLiteralRe)) {
      keys.add(m[2]);
    }
    if (shipNameDynamic.test(source)) {
      for (let size = 1; size <= 4; size++) {
        keys.add(`game.ships.name${size}`);
      }
    }
  }

  return keys;
}

function extractParams(message: string): string[] {
  const params = new Set<string>();
  const walk = (elements: ReturnType<typeof parse>) => {
    for (const el of elements) {
      const anyEl = el as unknown as {
        type: number;
        value?: string;
        options?: Record<string, unknown>;
        children?: ReturnType<typeof parse>;
      };
      // argument=1, number=2, date=3, time=4, select=5, plural=6, tag=8
      if ([1, 2, 3, 4, 5, 6].includes(anyEl.type) && typeof anyEl.value === 'string') {
        params.add(anyEl.value);
      }
      if ((anyEl.type === 6 || anyEl.type === 5) && anyEl.options && typeof anyEl.options === 'object') {
        for (const option of Object.values(anyEl.options as Record<string, { value: ReturnType<typeof parse> }>)) {
          if (option && Array.isArray(option.value)) walk(option.value);
        }
      }
      if (anyEl.type === 8) {
        if (typeof anyEl.value === 'string') params.add(anyEl.value);
        if (Array.isArray(anyEl.children)) walk(anyEl.children);
      }
    }
  };
  walk(parse(message, { captureLocation: false }));
  return Array.from(params).sort();
}

describe('i18n locales completeness', () => {
  const ru = flattenLocale('ru');
  const en = flattenLocale('en');
  const ruKeys = Object.keys(ru).sort();
  const enKeys = Object.keys(en).sort();

  it('has the same keys in ru and en', () => {
    expect(enKeys).toEqual(ruKeys);
  });

  it('has non-empty string values for all keys', () => {
    for (const locale of LOCALES) {
      const messages = locale === 'ru' ? ru : en;
      for (const [key, value] of Object.entries(messages)) {
        expect(typeof value, `${locale}:${key} type`).toBe('string');
        expect(value.trim().length, `${locale}:${key} empty`).toBeGreaterThan(0);
      }
    }
  });

  it('contains valid ICU messages in both locales', () => {
    for (const locale of LOCALES) {
      const messages = locale === 'ru' ? ru : en;
      for (const [key, value] of Object.entries(messages)) {
        expect(() => parse(value, { captureLocation: false }), `${locale}:${key} invalid ICU`).not.toThrow();
      }
    }
  });

  it('uses the same ICU parameters in ru and en for each key', () => {
    for (const key of ruKeys) {
      const ruParams = extractParams(ru[key]);
      const enParams = extractParams(en[key]);
      expect(enParams, key).toEqual(ruParams);
    }
  });

  it('has no unused or missing message keys in source', () => {
    const used = extractUsedKeys();
    const defined = new Set(ruKeys);

    const missing = Array.from(used)
      .filter((key) => !defined.has(key))
      .sort();
    const unused = ruKeys.filter((key) => !used.has(key)).sort();

    expect(missing, 'used in source but missing in locales').toEqual([]);
    expect(unused, 'defined in locales but not used in source').toEqual([]);
  });
});
