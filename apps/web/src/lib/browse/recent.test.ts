import { beforeEach, describe, expect, it } from 'vitest';

import { clearRecent, readRecent, rememberSearch } from './recent';

describe('recent searches', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the newest first, without repeats, at most six', () => {
    for (const term of ['شقة', 'سباك', 'شقة', 'a', 'بيتزا', 'أرض', 'صيدلية', 'تكييف', 'فيلا']) {
      rememberSearch(term);
    }

    expect(readRecent()).toEqual(['فيلا', 'تكييف', 'صيدلية', 'أرض', 'بيتزا', 'شقة']);
  });

  it('survives what it did not write, and clears', () => {
    localStorage.setItem('awez:recent-searches', '{oops');
    expect(readRecent()).toEqual([]);

    rememberSearch('سباك');
    clearRecent();
    expect(readRecent()).toEqual([]);
  });
});
