import { describe, expect, it } from 'vitest';

import { codeSchema, phoneSchema, photoProblem, profileSchema } from './forms';

const firstIssue = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe('profileSchema', () => {
  it('trims the name and keeps the district', () => {
    expect(profileSchema.parse({ name: '  منى السيد ', district_id: null })).toEqual({
      name: 'منى السيد',
      district_id: null,
    });
  });

  it('asks for a name, and not a longer one than the API takes', () => {
    expect(firstIssue(profileSchema.safeParse({ name: '   ', district_id: null }))).toBe('form.nameRequired');
    expect(firstIssue(profileSchema.safeParse({ name: 'م'.repeat(256), district_id: null }))).toBe('form.nameTooLong');
  });
});

describe('phoneSchema', () => {
  it('gives the number the way the API reads it', () => {
    expect(phoneSchema.parse({ phone: '+20 ١٠ ١٢٣٤ ٥٦٧٨' })).toEqual({ phone: '01012345678' });
  });

  it('refuses what is not an Egyptian mobile', () => {
    expect(firstIssue(phoneSchema.safeParse({ phone: '0482601234' }))).toBe('form.phoneInvalid');
  });
});

describe('codeSchema', () => {
  it('reads Arabic-Indic digits and spaces', () => {
    expect(codeSchema(6).parse({ code: '٤٨٣ ٩٢٠' })).toEqual({ code: '483920' });
  });

  it('wants exactly the length the API said', () => {
    expect(firstIssue(codeSchema(6).safeParse({ code: '4839' }))).toBe('form.codeLength');
    expect(codeSchema(4).safeParse({ code: '4839' }).success).toBe(true);
  });
});

describe('photoProblem', () => {
  it('takes the API’s photo types up to 10 MB', () => {
    expect(photoProblem({ type: 'image/webp', size: 10 * 1024 * 1024 })).toBeNull();
    expect(photoProblem({ type: 'image/gif', size: 10 })).toBe('form.photoType');
    expect(photoProblem({ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1 })).toBe('form.photoTooLarge');
  });
});
