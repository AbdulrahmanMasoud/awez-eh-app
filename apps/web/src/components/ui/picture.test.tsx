import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Picture } from './picture';

describe('Picture', () => {
  it("is a plain img with next/image's attributes: the API's size, loaded lazily", () => {
    render(
      <Picture src="https://media.test/a-thumb.webp" alt="شقة" width={480} height={360} className="object-cover" />,
    );

    const image = screen.getByRole('img', { name: 'شقة' });

    expect(image).toHaveAttribute('src', 'https://media.test/a-thumb.webp');
    expect(image).toHaveAttribute('width', '480');
    expect(image).toHaveAttribute('height', '360');
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');
    expect(image).toHaveClass('object-cover');
    expect(image).not.toHaveAttribute('srcset');
  });

  it("fetches the page's largest picture first", () => {
    render(<Picture src="https://media.test/a-large.webp" alt="" width={1600} height={1200} priority />);

    const image = screen.getByRole('presentation');

    expect(image).toHaveAttribute('loading', 'eager');
    expect(image).toHaveAttribute('fetchpriority', 'high');
  });
});
