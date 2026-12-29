import fs from 'node:fs';
import path from 'node:path';
import { parseSync } from 'oxc-parser';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const FRIENDS_DIR = path.join(SRC_DIR, 'features', 'friends');

// Demo identities and room codes used only in tests/stories/fixtures — never allowed in production code.
const DEMO_MARKERS = [
  'Алиса',
  'Борис',
  'Виктор',
  'Капитан',
  'Морской_Волк',
  'Морской волк',
  'Боцман',
  'Alice',
  'Bob',
  'Charlie',
  'Captain',
  'ABCDEFGH',
  'ROOM0001',
  'ABC23456',
  'BCD23456',
];

const LOCAL_ID_GENERATORS = ['Math.random', 'crypto.randomUUID', 'randomUUID('];

interface AstNode {
  [key: string]: unknown;
  type?: string;
}

function isProductionTsFile(file: string): boolean {
  if (!/\.[cm]?[jt]sx?$/.test(file)) {
    return false;
  }
  return (
    !/\.(test|stories|spec)\.[cm]?[jt]sx?$/.test(file) &&
    !/\.visual\.spec\./.test(file) &&
    !file.includes(`${path.sep}src${path.sep}test${path.sep}`)
  );
}

function collectFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') {
        continue;
      }
      out.push(...collectFiles(full));
    } else if (isProductionTsFile(full)) {
      out.push(full);
    }
  }
  return out;
}

function walkAst(node: unknown, visit: (node: AstNode) => void): void {
  if (typeof node !== 'object' || node === null) {
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      walkAst(item, visit);
    }
    return;
  }

  const record = node as AstNode;
  if (typeof record.type === 'string') {
    visit(record);
  }
  for (const [key, value] of Object.entries(record)) {
    if (key === 'parent') {
      continue;
    }
    walkAst(value, visit);
  }
}

function isForbiddenImport(specifier: string): boolean {
  return (
    specifier.startsWith('@/test') ||
    /(^|\/)src\/test(\/|$)/.test(specifier) ||
    /(^|\/)(\.\.\/)*test(\/|$)/.test(specifier) ||
    specifier.includes('fixtures') ||
    /\.(test|stories)(\.[jt]sx?)?$/.test(specifier)
  );
}

describe('friends production code uses only real server data (no demo names/statuses/rooms)', () => {
  it('has no demo identities, room codes, local ID generators or test fixtures in friends production files', () => {
    const files = collectFiles(FRIENDS_DIR);
    expect(files.length).toBeGreaterThan(20);

    const violations: string[] = [];

    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      const rel = path.relative(ROOT, file).replaceAll('\\', '/');
      const parsed = parseSync(file, source);
      expect(parsed.errors, `${rel} should parse cleanly`).toEqual([]);

      for (const generator of LOCAL_ID_GENERATORS) {
        if (source.includes(generator)) {
          violations.push(`${rel}: uses local ID generator ${generator}`);
        }
      }

      walkAst(parsed.program, (node) => {
        if (
          node.type === 'ImportDeclaration' ||
          node.type === 'ExportNamedDeclaration' ||
          node.type === 'ExportAllDeclaration'
        ) {
          const sourceNode = node.source as { value?: unknown } | null | undefined;
          if (typeof sourceNode?.value === 'string' && isForbiddenImport(sourceNode.value)) {
            violations.push(`${rel}: imports test/fixture module ${sourceNode.value}`);
          }
          return;
        }

        if (node.type === 'CallExpression' && node.callee !== undefined) {
          const callee = node.callee as AstNode;
          if (callee.type === 'Import') {
            const args = Array.isArray(node.arguments) ? node.arguments : [];
            const first = args[0] as { value?: unknown } | undefined;
            if (typeof first?.value === 'string' && isForbiddenImport(first.value)) {
              violations.push(`${rel}: dynamic-imports test/fixture module ${first.value}`);
            }
          }
          return;
        }

        if (node.type === 'Literal' && typeof node.value === 'string') {
          for (const marker of DEMO_MARKERS) {
            if (node.value.includes(marker)) {
              violations.push(`${rel}: demo literal "${node.value}" contains "${marker}"`);
            }
          }
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it('no production file in src imports test fixtures or src/test helpers', () => {
    const files = collectFiles(SRC_DIR);
    const violations: string[] = [];

    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      const rel = path.relative(ROOT, file).replaceAll('\\', '/');
      const parsed = parseSync(file, source);

      walkAst(parsed.program, (node) => {
        if (
          node.type === 'ImportDeclaration' ||
          node.type === 'ExportNamedDeclaration' ||
          node.type === 'ExportAllDeclaration'
        ) {
          const sourceNode = node.source as { value?: unknown } | null | undefined;
          if (
            typeof sourceNode?.value === 'string' &&
            (sourceNode.value.startsWith('@/test') ||
              /(^|\/)src\/test(\/|$)/.test(sourceNode.value) ||
              sourceNode.value.includes('fixtures'))
          ) {
            violations.push(`${rel}: imports ${sourceNode.value}`);
          }
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
