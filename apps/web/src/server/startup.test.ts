import { describe, expect, it, vi } from 'vitest';

import { stopUnlessConfigured } from './startup';

describe('stopUnlessConfigured', () => {
  it('says what is missing and stops the process', () => {
    const write = vi.fn();
    const exit = vi.fn();

    stopUnlessConfigured(['AWEZ_API_URL is not set.', 'AWEZ_SITE_URL is not set.'], { write, exit });

    expect(write).toHaveBeenCalledWith(
      'The site cannot start:\n- AWEZ_API_URL is not set.\n- AWEZ_SITE_URL is not set.\nSee docs/DEPLOY.md.',
    );
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('does nothing when nothing is missing', () => {
    const write = vi.fn();
    const exit = vi.fn();

    stopUnlessConfigured([], { write, exit });

    expect(write).not.toHaveBeenCalled();
    expect(exit).not.toHaveBeenCalled();
  });
});
