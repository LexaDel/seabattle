import { parse } from '@formatjs/icu-messageformat-parser';
import fs from 'node:fs';
import path from 'node:path';
import { parseSync } from 'oxc-parser';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const LOCALES_DIR = path.join(ROOT, 'src/shared/i18n/locales');
const LOCALES = ['ru', 'en'] as const;
const LOCALE_NAMESPACES = ['ru', 'en'] as const;

type Messages = Record<string, string>;

interface AstNode {
  type?: string;
  start?: number;
  value?: unknown;
  name?: unknown;
  [key: string]: unknown;
}

interface ValuesInfo {
  provided: Set<string>;
  hasSpread: boolean;
  isObject: boolean;
}

interface TranslationCall {
  file: string;
  line: number;
  keys: string[];
  templatePrefixes: string[];
  values: unknown;
}

function listNamespaces(locale: string): string[] {
  return fs
    .readdirSync(path.join(LOCALES_DIR, locale))
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length))
    .toSorted();
}

const NAMESPACES = listNamespaces('ru');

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

function getTemplateValue(node: unknown): string | null {
  if (typeof node !== 'object' || node === null) {
    return null;
  }

  const quasis = (node as AstNode).quasis;
  if (!Array.isArray(quasis) || quasis.length !== 1) {
    return null;
  }

  const value = (quasis[0] as AstNode | undefined)?.value as { cooked?: string; raw?: string } | undefined;
  return value?.cooked ?? value?.raw ?? null;
}

function collectKeyCandidates(node: unknown, literalKeys: string[], templatePrefixes: string[]): void {
  if (typeof node !== 'object' || node === null) {
    return;
  }

  const record = node as AstNode;
  switch (record.type) {
    case 'Literal':
      if (typeof record.value === 'string') {
        literalKeys.push(record.value);
      }
      return;
    case 'TemplateLiteral': {
      const staticValue = getTemplateValue(record);
      if (staticValue !== null) {
        literalKeys.push(staticValue);
        return;
      }

      const quasis = record.quasis;
      if (Array.isArray(quasis) && quasis.length > 0) {
        const first = quasis[0] as AstNode | undefined;
        const value = first?.value as { cooked?: string; raw?: string } | undefined;
        const prefix = value?.cooked ?? value?.raw;
        if (prefix) {
          templatePrefixes.push(prefix);
        }
      }
      return;
    }
    case 'ConditionalExpression':
      collectKeyCandidates(record.consequent, literalKeys, templatePrefixes);
      collectKeyCandidates(record.alternate, literalKeys, templatePrefixes);
      return;
    case 'LogicalExpression':
      collectKeyCandidates(record.left, literalKeys, templatePrefixes);
      collectKeyCandidates(record.right, literalKeys, templatePrefixes);
      return;
    case 'ParenthesizedExpression':
    case 'TSAsExpression':
    case 'TSNonNullExpression':
    case 'TSSatisfiesExpression':
      collectKeyCandidates(record.expression, literalKeys, templatePrefixes);
      return;
    default:
      return;
  }
}

function getValuesInfo(node: unknown): ValuesInfo | null {
  if (node === undefined) {
    return null;
  }

  if (typeof node !== 'object' || node === null) {
    return { provided: new Set(), hasSpread: true, isObject: false };
  }

  const record = node as AstNode;
  if (record.type !== 'ObjectExpression') {
    return { provided: new Set(), hasSpread: true, isObject: false };
  }

  const provided = new Set<string>();
  let hasSpread = false;
  const properties = Array.isArray(record.properties) ? record.properties : [];

  for (const property of properties) {
    if (typeof property !== 'object' || property === null) {
      hasSpread = true;
      continue;
    }

    const prop = property as AstNode;
    if (prop.type === 'SpreadElement') {
      hasSpread = true;
      continue;
    }

    if (prop.type !== 'Property' || prop.computed === true) {
      hasSpread = true;
      continue;
    }

    const key = prop.key as AstNode | undefined;
    if (key?.type === 'Identifier' && typeof key.name === 'string') {
      provided.add(key.name);
    } else if (key?.type === 'Literal' && typeof key.value === 'string') {
      provided.add(key.value);
    } else {
      hasSpread = true;
    }
  }

  return { provided, hasSpread, isObject: true };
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
  return Array.from(params).toSorted();
}

function getLineNumber(source: string, offset: number): number {
  return source.slice(0, offset).split(/\r?\n/).length;
}

function extractUsage(definedKeys: Messages): { usedKeys: Set<string>; errors: string[] } {
  const prefixes = new Set(Object.keys(definedKeys).map((key) => key.split('.')[0]));
  const keyLikePattern = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+$/;
  const srcDir = path.join(ROOT, 'src');
  const files = collectFiles(srcDir, ['.ts', '.tsx']).filter(
    (file) =>
      !file.endsWith('.test.ts') &&
      !file.endsWith('.test.tsx') &&
      !file.endsWith('.stories.tsx') &&
      !file.endsWith('.stories.ts') &&
      !file.endsWith('.visual.test.tsx'),
  );

  const usedKeys = new Set<string>();
  const errors: string[] = [];
  const calls: TranslationCall[] = [];

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const parsed = parseSync(file, source);
    const rel = path.relative(ROOT, file).replaceAll('\\', '/');

    if (parsed.errors.length > 0) {
      errors.push(`${rel}: failed to parse (${parsed.errors.map((error) => error.message).join('; ')})`);
      continue;
    }

    walkAst(parsed.program, (node) => {
      if (node.type === 'Literal' && typeof node.value === 'string') {
        const value = node.value;
        if (keyLikePattern.test(value)) {
          const prefix = value.slice(0, value.indexOf('.'));
          if (prefixes.has(prefix)) {
            usedKeys.add(value);
          }
        }
        return;
      }

      if (node.type === 'CallExpression') {
        const callee = node.callee as AstNode | undefined;
        if (callee?.type === 'Identifier' && (callee.name === 't' || callee.name === 'rich')) {
          const args = Array.isArray(node.arguments) ? node.arguments : [];
          const literalKeys: string[] = [];
          const templatePrefixes: string[] = [];
          collectKeyCandidates(args[0], literalKeys, templatePrefixes);

          for (const prefix of templatePrefixes) {
            const matchingKeys = Object.keys(definedKeys).filter((key) => key.startsWith(prefix));
            if (matchingKeys.length === 0) {
              errors.push(`${rel}: unknown dynamic key prefix ${JSON.stringify(prefix)}`);
            }
            for (const key of matchingKeys) {
              usedKeys.add(key);
            }
          }

          calls.push({
            file: rel,
            line: getLineNumber(source, typeof node.start === 'number' ? node.start : 0),
            keys: literalKeys,
            templatePrefixes,
            values: args[1],
          });
        }
      }
    });
  }

  for (const call of calls) {
    const expandedKeys = call.templatePrefixes.flatMap((prefix) =>
      Object.keys(definedKeys).filter((key) => key.startsWith(prefix)),
    );

    for (const key of [...call.keys, ...expandedKeys]) {
      if (!(key in definedKeys)) {
        errors.push(`${call.file}:${call.line}: unknown message key ${JSON.stringify(key)}`);
        continue;
      }

      const params = extractParams(definedKeys[key]);
      const valuesInfo = getValuesInfo(call.values);

      if (params.length === 0) {
        if (valuesInfo?.isObject && !valuesInfo.hasSpread) {
          for (const provided of valuesInfo.provided) {
            errors.push(
              `${call.file}:${call.line}: ${JSON.stringify(key)} does not accept parameter ${JSON.stringify(provided)}`,
            );
          }
        }
        continue;
      }

      if (valuesInfo === null) {
        errors.push(
          `${call.file}:${call.line}: ${JSON.stringify(key)} requires parameters ${params.join(', ')}, but none were passed`,
        );
        continue;
      }

      if (!valuesInfo.isObject) {
        continue;
      }

      for (const provided of valuesInfo.provided) {
        if (!params.includes(provided)) {
          errors.push(
            `${call.file}:${call.line}: ${JSON.stringify(key)} does not accept parameter ${JSON.stringify(provided)}`,
          );
        }
      }

      if (!valuesInfo.hasSpread) {
        for (const param of params) {
          if (!valuesInfo.provided.has(param)) {
            errors.push(
              `${call.file}:${call.line}: missing call argument ${JSON.stringify(param)} for ${JSON.stringify(key)}`,
            );
          }
        }
      }
    }
  }

  return { usedKeys, errors };
}

describe('i18n locales completeness', () => {
  const ru = flattenLocale('ru');
  const en = flattenLocale('en');
  const ruKeys = Object.keys(ru).toSorted();
  const enKeys = Object.keys(en).toSorted();

  it('has the same namespaces in ru and en', () => {
    for (const locale of LOCALE_NAMESPACES) {
      expect(listNamespaces(locale), locale).toEqual(NAMESPACES);
    }
  });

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

  it('has no missing keys and passes matching parameters at t/rich call sites', () => {
    const { usedKeys, errors } = extractUsage(ru);

    const missing = Array.from(usedKeys)
      .filter((key) => !(key in ru))
      .toSorted();
    const unused = ruKeys.filter((key) => !usedKeys.has(key));

    expect(missing, 'used in source but missing in locales').toEqual([]);
    expect(errors, 'invalid t/rich key or parameter usage').toEqual([]);
    expect(unused, 'defined in locales but not used in source').toEqual([]);
  });
});
