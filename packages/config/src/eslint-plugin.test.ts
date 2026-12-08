import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterAll, describe, it } from 'vitest';

import plugin, { physicalUtilities } from './eslint-plugin.js';

RuleTester.afterAll = afterAll;
RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

describe('physicalUtilities', () => {
  it('finds left and right utilities under their variants and signs', ({ expect }) => {
    expect(
      physicalUtilities('flex ml-2 md:hover:pr-4 -left-1 !right-0 text-left rounded-tl-lg border-l scroll-ml-2'),
    ).toEqual(['ml-2', 'pr-4', 'left-1', 'right-0', 'text-left', 'rounded-tl-lg', 'border-l', 'scroll-ml-2']);
  });

  it('leaves logical utilities and look-alikes', ({ expect }) => {
    expect(
      physicalUtilities(
        'ms-2 pe-4 start-0 end-0 text-start rounded-s-lg border-e inset-x-0 placeholder:text-muted leading-6 mx-auto',
      ),
    ).toEqual([]);
  });
});

tester.run('no-physical-direction', plugin.rules['no-physical-direction'], {
  valid: ['const a = <p className="ms-2 pe-4 text-start" />;', 'const side = "left";'],
  invalid: [
    {
      code: 'const a = <p className="flex ml-2" />;',
      errors: [{ messageId: 'physical', data: { utility: 'ml-2', logical: 'ms-2' } }],
    },
    { code: 'const a = <p className={`right-0 ${x}`} />;', errors: [{ messageId: 'physical' }] },
    {
      code: 'const cls = active ? "text-right" : "pl-4";',
      errors: [{ messageId: 'physical' }, { messageId: 'physical' }],
    },
  ],
});

tester.run('no-literal-text', plugin.rules['no-literal-text'], {
  valid: [
    'const a = <p>{t("home.title")}</p>;',
    'const a = <p aria-label={t("home.searchLabel")} className="flex" />;',
    'const a = <p>{count} · {price}</p>;',
    'const a = <input type="search" name="q" autoComplete="off" />;',
  ],
  invalid: [
    { code: 'const a = <p>عاوز إيه</p>;', errors: [{ messageId: 'literal' }] },
    { code: 'const a = <p>Sign in</p>;', errors: [{ messageId: 'literal' }] },
    { code: 'const a = <p>{"Sign in"}</p>;', errors: [{ messageId: 'literal' }] },
    { code: 'const a = <input placeholder="بحث" />;', errors: [{ messageId: 'literal' }] },
    { code: 'const a = <button aria-label={"Close"} />;', errors: [{ messageId: 'literal' }] },
    { code: 'const a = <img alt={`Photo`} />;', errors: [{ messageId: 'literal' }] },
  ],
});

tester.run('no-hex-color', plugin.rules['no-hex-color'], {
  valid: ['const a = <a href="#content" className="bg-green" />;', 'const id = "#section-2";'],
  invalid: [
    { code: 'const a = <p style={{ color: "#0B6B37" }} />;', errors: [{ messageId: 'hex' }] },
    { code: 'const a = <p className="bg-[#fff]" />;', errors: [{ messageId: 'hex' }] },
    { code: 'const shadow = `0 0 4px #00000022`;', errors: [{ messageId: 'hex' }] },
  ],
});
