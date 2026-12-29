import { describe, expect, it, vi } from 'vitest';

import plugin, { isInlineFunctionOrBind } from '../../scripts/lint/no-inline-jsx-function.mjs';

const callExpr = (callee: unknown) => ({ type: 'CallExpression', callee });
const bindMember = (computed: boolean, name: string) => ({
  type: 'MemberExpression',
  computed,
  property: computed ? { type: 'Literal', value: name } : { type: 'Identifier', name },
});

describe('no-inline-jsx-function local oxlint rule', () => {
  it('flags inline functions, IIFEs, bind calls and TS-wrapped functions', () => {
    expect(isInlineFunctionOrBind({ type: 'ArrowFunctionExpression' })).toBe(true);
    expect(isInlineFunctionOrBind({ type: 'FunctionExpression' })).toBe(true);
    expect(isInlineFunctionOrBind(callExpr({ type: 'ArrowFunctionExpression' }))).toBe(true);
    expect(isInlineFunctionOrBind(callExpr({ type: 'FunctionExpression' }))).toBe(true);
    expect(isInlineFunctionOrBind(callExpr(bindMember(false, 'bind')))).toBe(true);
    expect(isInlineFunctionOrBind(callExpr(bindMember(true, 'bind')))).toBe(true);
    expect(isInlineFunctionOrBind({ type: 'TSAsExpression', expression: { type: 'ArrowFunctionExpression' } })).toBe(
      true,
    );
  });

  it('allows identifiers, other calls and non-function expressions', () => {
    expect(isInlineFunctionOrBind(null)).toBe(false);
    expect(isInlineFunctionOrBind({ type: 'Identifier', name: 'handleClick' })).toBe(false);
    expect(isInlineFunctionOrBind(callExpr({ type: 'Identifier', name: 'getHandler' }))).toBe(false);
    expect(isInlineFunctionOrBind(callExpr(bindMember(false, 'toString')))).toBe(false);
    expect(isInlineFunctionOrBind(callExpr(bindMember(true, 'bind')))).toBe(true);
    expect(isInlineFunctionOrBind(callExpr({ type: 'Identifier', name: 'x' }))).toBe(false);
  });

  it('reports only JSX attributes with expression containers that hold inline functions', () => {
    const report = vi.fn();
    const visitor = plugin.rules['no-inline-jsx-function'].createOnce({ report });
    const arrow = { type: 'ArrowFunctionExpression' };

    visitor.JSXAttribute({ value: { type: 'Literal', value: 'text' } });
    visitor.JSXAttribute({ value: null });
    visitor.JSXAttribute({ value: { type: 'JSXExpressionContainer', expression: { type: 'Identifier' } } });
    expect(report).not.toHaveBeenCalled();

    const inlineAttr = { value: { type: 'JSXExpressionContainer', expression: arrow } };
    visitor.JSXAttribute(inlineAttr);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith({ node: arrow, messageId: 'inlineFunction' });
  });
});
