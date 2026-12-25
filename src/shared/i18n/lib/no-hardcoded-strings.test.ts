import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');

const EXCLUDED_FILE_PATTERNS = [
  /\.test\.[cm]?[jt]sx?$/,
  /\.stories\.[cm]?[jt]sx?$/,
  /\.visual\.spec\.[cm]?[jt]sx?$/,
  /[\\/]src[\\/]test[\\/]/,
  /[\\/]src[\\/]shared[\\/]i18n[\\/]locales[\\/]/,
];

// Explicit allowlist for non-UI Cyrillic strings that are intentionally kept in production code.
const ALLOWED: Array<{ file: string; contains: string; reason: string }> = [
  {
    file: 'src/shared/i18n/config.ts',
    contains: 'Русский',
    reason: 'Locale display name metadata',
  },
  {
    file: 'src/shared/i18n/config.ts',
    contains: 'Морской бой',
    reason: 'Locale app title metadata',
  },
  {
    file: 'src/entities/field/ui/Field/Field.tsx',
    contains: "const LETTERS = 'АБВГДЕЖЗИК';",
    reason: 'Game coordinate notation (A-K equivalent), must not be localized',
  },
  {
    file: 'src/entities/cell/lib/getCellCoordinate.ts',
    contains: "const LETTERS = 'АБВГДЕЖЗИК';",
    reason: 'Game coordinate notation (A-K equivalent), must not be localized',
  },
  {
    file: 'src/entities/cell/lib/getCellLabel.ts',
    contains: 'Клетка',
    reason: 'Fallback only when translator is not provided; production callers pass t()',
  },
  {
    file: 'src/features/auth/model/errors.ts',
    contains: 'Не удалось подключиться к серверу',
    reason: 'Legacy error-message alias mapping (data), not user-facing UI text',
  },
];

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', 'build', 'coverage', '.git'].includes(entry.name)) continue;
      out.push(...collectFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function isExcluded(file: string): boolean {
  return EXCLUDED_FILE_PATTERNS.some((pattern) => pattern.test(file));
}

function isAllowed(file: string, line: string): boolean {
  const rel = file.replaceAll('\\', '/');
  return ALLOWED.some((entry) => rel.endsWith(entry.file) && line.includes(entry.contains));
}

describe('no hardcoded Cyrillic strings in production TS/TSX', () => {
  it('has no Cyrillic strings outside explicit allowlist', () => {
    const files = collectFiles(SRC_DIR).filter((file) => !isExcluded(file));
    const violations: string[] = [];

    for (const file of files) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        if (!/[А-Яа-яЁё]/.test(line)) return;
        if (isAllowed(file, line)) return;
        const rel = path.relative(ROOT, file).replaceAll('\\', '/');
        violations.push(`${rel}:${index + 1}: ${line.trim()}`);
      });
    }

    expect(
      violations,
      'Hardcoded Cyrillic strings found in production TS/TSX. Localize them or add an explicit allowlist entry with reason.',
    ).toEqual([]);
  });
});
