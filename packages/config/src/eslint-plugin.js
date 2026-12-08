/**
 * The rules of CLAUDE.md that a linter can hold: logical CSS only, no literal text in
 * components, no hex colours outside the tokens. Plain JavaScript: ESLint loads it as it is.
 */

const VARIANT = /^(?:[\w-]+(?:\[[^\]]*\])?:)+/;
// A side needs a value to be a utility (`left-0`, `ml-2`): the bare word is ordinary English.
const PHYSICAL =
  /^(?:(?:scroll-)?[mp][lr]|left|right)-.|^(?:border-[lr]|rounded-(?:[lr]|t[lr]|b[lr]))(?:-|$)|^(?:text|float|clear)-(?:left|right)$/;
const LOGICAL = {
  ml: 'ms',
  mr: 'me',
  pl: 'ps',
  pr: 'pe',
  left: 'start',
  right: 'end',
  'text-left': 'text-start',
  'text-right': 'text-end',
  'border-l': 'border-s',
  'border-r': 'border-e',
  'rounded-l': 'rounded-s',
  'rounded-r': 'rounded-e',
};
const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/;
const LETTER = /\p{L}/u;
const TEXT_ATTRIBUTES = new Set(['aria-label', 'aria-description', 'aria-placeholder', 'alt', 'placeholder', 'title']);

/** The physical utilities in a string of classes, without their variants. */
export function physicalUtilities(text) {
  return text
    .split(/\s+/)
    .map((token) => token.replace(VARIANT, '').replace(/^[!-]+/, ''))
    .filter((token) => PHYSICAL.test(token));
}

function suggestion(utility) {
  const key = Object.keys(LOGICAL)
    .sort((a, b) => b.length - a.length)
    .find((name) => utility === name || utility.startsWith(`${name}-`));

  return key === undefined ? 'its logical form' : `${LOGICAL[key]}${utility.slice(key.length)}`;
}

function strings(context, check) {
  return {
    Literal(node) {
      if (typeof node.value === 'string') {
        check(node, node.value);
      }
    },
    TemplateElement(node) {
      check(node, node.value.cooked ?? '');
    },
  };
}

const noPhysicalDirection = {
  meta: {
    type: 'problem',
    docs: { description: 'Arabic is right-to-left: use logical utilities (ms-, pe-, start-, text-start).' },
    messages: { physical: '"{{utility}}" is a left/right utility. Use {{logical}}: the layout must mirror in Arabic.' },
    schema: [],
  },
  create(context) {
    return strings(context, (node, text) => {
      for (const utility of physicalUtilities(text)) {
        context.report({ node, messageId: 'physical', data: { utility, logical: suggestion(utility) } });
      }
    });
  },
};

const noLiteralText = {
  meta: {
    type: 'problem',
    docs: { description: 'Every user-facing string comes from @awez/i18n.' },
    messages: { literal: 'Literal text "{{text}}". Put it in @awez/i18n and use t().' },
    schema: [],
  },
  create(context) {
    const report = (node, text) =>
      context.report({ node, messageId: 'literal', data: { text: text.trim().slice(0, 40) } });

    return {
      JSXText(node) {
        if (LETTER.test(node.value)) {
          report(node, node.value);
        }
      },
      JSXExpressionContainer(node) {
        const { expression, parent } = node;
        const text =
          expression.type === 'Literal' && typeof expression.value === 'string'
            ? expression.value
            : expression.type === 'TemplateLiteral' && expression.expressions.length === 0
              ? (expression.quasis[0]?.value.cooked ?? '')
              : null;

        if (text === null || !LETTER.test(text)) {
          return;
        }

        if (parent.type === 'JSXElement' || parent.type === 'JSXFragment') {
          report(node, text);
        } else if (parent.type === 'JSXAttribute' && TEXT_ATTRIBUTES.has(String(parent.name.name))) {
          report(node, text);
        }
      },
      JSXAttribute(node) {
        if (
          TEXT_ATTRIBUTES.has(String(node.name.name)) &&
          node.value?.type === 'Literal' &&
          typeof node.value.value === 'string' &&
          LETTER.test(node.value.value)
        ) {
          report(node, node.value.value);
        }
      },
    };
  },
};

const noHexColor = {
  meta: {
    type: 'problem',
    docs: { description: 'Colours come from @awez/tokens, as Tailwind utilities or TypeScript values.' },
    messages: {
      hex: 'Hex colour "{{color}}". Use a token: a utility such as bg-green, or `colors` from @awez/tokens.',
    },
    schema: [],
  },
  create(context) {
    return strings(context, (node, text) => {
      const match = HEX.exec(text);

      if (match !== null) {
        context.report({ node, messageId: 'hex', data: { color: match[0] } });
      }
    });
  },
};

export default {
  meta: { name: 'eslint-plugin-awez' },
  rules: {
    'no-physical-direction': noPhysicalDirection,
    'no-literal-text': noLiteralText,
    'no-hex-color': noHexColor,
  },
};
