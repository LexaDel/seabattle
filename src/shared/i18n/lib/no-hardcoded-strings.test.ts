import fs from 'node:fs';
import path from 'node:path';
import { parseSync } from 'oxc-parser';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const LETTERS_RE = /[A-Za-zА-Яа-яЁё]/;

const EXCLUDED_FILE_PATTERNS = [
  /\.test\.[cm]?[jt]sx?$/,
  /\.stories\.[cm]?[jt]sx?$/,
  /\.visual\.spec\.[cm]?[jt]sx?$/,
  /[\\/]src[\\/]test[\\/]/,
  /[\\/]src[\\/]shared[\\/]i18n[\\/]locales[\\/]/,
];

const USER_FACING_PROPS = new Set(['aria-label', 'ariaLabel', 'title', 'placeholder', 'alt', 'label', 'description']);

// Explicit allowlist for technical/game strings that are intentionally kept in production code.
const ALLOWED: Array<{ file: string; contains?: string; equals?: string; reason: string }> = [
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
    file: 'src/features/ship-placement/ui/Instruction/Instruction.tsx',
    equals: 'i',
    reason: 'Technical hint icon glyph',
  },
  {
    file: 'src/widgets/battleship/ui/BattleShip/PlayerInfoBarItem.tsx',
    equals: 'i',
    reason: 'Technical info icon glyph',
  },
];

interface AstNode {
  type?: string;
  start?: number;
  end?: number;
  value?: unknown;
  name?: unknown;
  [key: string]: unknown;
}

interface RenderableString {
  text: string;
  start: number;
}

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
  return ALLOWED.some((entry) => {
    if (!rel.endsWith(entry.file)) {
      return false;
    }
    if (entry.equals !== undefined) {
      return line.trim() === entry.equals;
    }
    return line.includes(entry.contains ?? '');
  });
}

function walkAst(value: unknown, visit: (node: AstNode) => void): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      walkAst(item, visit);
    }
    return;
  }

  if (typeof value !== 'object' || value === null) {
    return;
  }

  const node = value as AstNode;
  if (typeof node.type === 'string') {
    visit(node);
  }

  for (const [key, child] of Object.entries(node)) {
    if (key === 'parent') continue;
    walkAst(child, visit);
  }
}

function collectRenderableStrings(node: unknown, out: RenderableString[]): void {
  if (typeof node !== 'object' || node === null) {
    return;
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      collectRenderableStrings(item, out);
    }
    return;
  }

  const record = node as AstNode;
  const start = typeof record.start === 'number' ? record.start : 0;

  switch (record.type) {
    case 'Literal':
      if (typeof record.value === 'string' && LETTERS_RE.test(record.value)) {
        out.push({ text: record.value, start });
      }
      return;
    case 'TemplateLiteral': {
      const quasis = Array.isArray(record.quasis) ? record.quasis : [];
      const text = quasis
        .map((quasi) => {
          const value = (quasi as AstNode | undefined)?.value as { cooked?: string; raw?: string } | undefined;
          return value?.cooked ?? value?.raw ?? '';
        })
        .join('${}');
      if (LETTERS_RE.test(text)) {
        out.push({ text, start });
      }
      const expressions = Array.isArray(record.expressions) ? record.expressions : [];
      for (const expression of expressions) {
        collectRenderableStrings(expression, out);
      }
      return;
    }
    case 'ConditionalExpression':
      collectRenderableStrings(record.consequent, out);
      collectRenderableStrings(record.alternate, out);
      return;
    case 'LogicalExpression':
      collectRenderableStrings(record.right, out);
      return;
    case 'BinaryExpression':
      if (record.operator === '+') {
        collectRenderableStrings(record.left, out);
        collectRenderableStrings(record.right, out);
      }
      return;
    case 'SequenceExpression': {
      const expressions = Array.isArray(record.expressions) ? record.expressions : [];
      if (expressions.length > 0) {
        collectRenderableStrings(expressions[expressions.length - 1], out);
      }
      return;
    }
    case 'JSXExpressionContainer':
      collectRenderableStrings(record.expression, out);
      return;
    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSNonNullExpression':
    case 'TSSatisfiesExpression':
      collectRenderableStrings(record.expression, out);
      return;
    case 'CallExpression': {
      const callee = record.callee as AstNode | undefined;
      if (callee?.type === 'Identifier' && (callee.name === 't' || callee.name === 'rich')) {
        return;
      }
      return;
    }
    default:
      return;
  }
}

function findHardcodedJsxStrings(): string[] {
  const files = collectFiles(SRC_DIR).filter((file) => !isExcluded(file));
  const violations: string[] = [];

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file).replaceAll('\\', '/');
    const lines = source.split(/\r?\n/);
    const parsed = parseSync(file, source);
    if (parsed.errors.length > 0) {
      violations.push(`${rel}: failed to parse (${parsed.errors.map((error) => error.message).join('; ')})`);
      continue;
    }

    const found: RenderableString[] = [];
    const report = (kind: string, stringStart: number, text: string) => {
      const line = getLineNumber(source, stringStart);
      const lineText = lines[line - 1] ?? '';
      if (isAllowed(file, lineText)) return;
      found.push({
        text: `${rel}:${line}: hardcoded ${kind} string ${JSON.stringify(text.trim())}`,
        start: stringStart,
      });
    };

    walkAst(parsed.program, (node) => {
      if (node.type === 'JSXText') {
        if (typeof node.value === 'string' && LETTERS_RE.test(node.value)) {
          const leadingWhitespace = node.value.length - node.value.trimStart().length;
          const start = (typeof node.start === 'number' ? node.start : 0) + leadingWhitespace;
          report('JSX text', start, node.value);
        }
        return;
      }

      if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
        const children = Array.isArray(node.children) ? node.children : [];
        for (const child of children) {
          if (typeof child !== 'object' || child === null) continue;
          const childNode = child as AstNode;
          if (childNode.type !== 'JSXExpressionContainer') continue;
          const strings: RenderableString[] = [];
          collectRenderableStrings(childNode.expression, strings);
          for (const item of strings) {
            report('JSX expression', item.start, item.text);
          }
        }
        return;
      }

      if (node.type === 'JSXAttribute') {
        const name = (node.name as AstNode | undefined)?.name;
        if (typeof name !== 'string' || !USER_FACING_PROPS.has(name)) {
          return;
        }

        const value = node.value as AstNode | undefined;
        if (!value) return;

        if (value.type === 'Literal' && typeof value.value === 'string' && LETTERS_RE.test(value.value)) {
          report(`prop "${name}"`, typeof value.start === 'number' ? value.start : 0, value.value);
          return;
        }

        if (value.type === 'JSXExpressionContainer') {
          const strings: RenderableString[] = [];
          collectRenderableStrings(value.expression, strings);
          for (const item of strings) {
            report(`prop "${name}"`, item.start, item.text);
          }
        }
      }
    });

    violations.push(...found.map((item) => item.text));
  }

  return violations;
}

function getLineNumber(source: string, offset: number): number {
  return source.slice(0, offset).split(/\r?\n/).length;
}

describe('no hardcoded user-facing strings in production TS/TSX', () => {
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

  it('has no hardcoded Latin/Cyrillic text in JSX or user-facing props', () => {
    expect(
      findHardcodedJsxStrings(),
      'Hardcoded UI strings found in JSX text or user-facing props. Localize them via i18n or add an explicit allowlist entry with reason.',
    ).toEqual([]);
  });
});
