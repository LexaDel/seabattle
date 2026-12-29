/**
 * Local oxlint rule (jsx-no-bind semantics): forbids inline arrow/function expressions,
 * immediately invoked functions and .bind(...) calls directly inside JSX props.
 * Named handlers in the component body are allowed without requiring useCallback.
 */

const INLINE_FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression']);
const TS_EXPRESSION_WRAPPERS = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression']);

function unwrapExpression(expression) {
  let current = expression;
  while (current != null && TS_EXPRESSION_WRAPPERS.has(current.type)) {
    current = current.expression;
  }
  return current;
}

export function isInlineFunctionOrBind(expression) {
  const expr = unwrapExpression(expression);
  if (expr == null) {
    return false;
  }

  if (INLINE_FUNCTION_TYPES.has(expr.type)) {
    return true;
  }

  if (expr.type !== 'CallExpression') {
    return false;
  }

  const callee = unwrapExpression(expr.callee);
  if (callee != null && INLINE_FUNCTION_TYPES.has(callee.type)) {
    return true;
  }

  return (
    callee?.type === 'MemberExpression' &&
    ((callee.computed === false && callee.property?.name === 'bind') ||
      (callee.computed === true && callee.property?.value === 'bind'))
  );
}

const plugin = {
  meta: {
    name: 'local',
    version: '1.0.0',
  },
  rules: {
    'no-inline-jsx-function': {
      meta: {
        type: 'problem',
        messages: {
          inlineFunction:
            'Avoid inline functions and .bind() in JSX props. Extract a named handler in the component body (useCallback only when memoization is needed).',
        },
        schema: [],
      },
      createOnce(context) {
        return {
          JSXAttribute(node) {
            const value = node.value;
            if (value?.type !== 'JSXExpressionContainer') {
              return;
            }

            if (isInlineFunctionOrBind(value.expression)) {
              context.report({ node: value.expression, messageId: 'inlineFunction' });
            }
          },
        };
      },
    },
  },
};

export default plugin;
