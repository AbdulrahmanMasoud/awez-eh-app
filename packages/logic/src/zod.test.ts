import { globalConfig } from 'zod/v4/core';
import { describe, expect, it } from 'vitest';

import { z } from './zod';

describe('zod as the schemas use it', () => {
  it('never compiles parsers with `new Function`, which a strict CSP refuses', () => {
    expect(globalConfig.jitless).toBe(true);
    expect(z.object({ a: z.string() }).parse({ a: 'x' })).toEqual({ a: 'x' });
  });
});
