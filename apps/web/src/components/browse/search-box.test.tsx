import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { suggestions } from '@/test/browse-fixtures';
import { renderApp } from '@/test/render';

import { router } from '../../../vitest.setup';
import { SearchBox, suggestionHref } from './search-box';

describe('the search box', () => {
  it('is a plain form to /search, so it works before any script', () => {
    renderApp(<SearchBox term="" />);

    const field = screen.getByRole('combobox', { name: 'بحث' });

    expect(field).toHaveAttribute('name', 'q');
    expect(field.closest('form')).toHaveAttribute('action', '/search');
  });

  it("lists the API's suggestions and opens the one chosen with the keyboard", async () => {
    renderApp(<SearchBox term="" />);

    await userEvent.type(screen.getByRole('combobox', { name: 'بحث' }), 'مط');

    const options = await screen.findAllByRole('option');

    expect(options).toHaveLength(suggestions.length);

    await userEvent.keyboard('{ArrowDown}{Enter}');

    expect(router.push).toHaveBeenCalledWith(suggestionHref(suggestions[0] ?? {}));
  });

  it('remembers what was searched, on this device only, and clears it', async () => {
    const { unmount } = renderApp(<SearchBox term="سباك" />);

    unmount();
    renderApp(<SearchBox term="" />);

    expect(await screen.findByRole('link', { name: 'سباك' })).toHaveAttribute(
      'href',
      '/search?q=%D8%B3%D8%A8%D8%A7%D9%83',
    );

    await userEvent.click(screen.getByRole('button', { name: 'امسح' }));

    expect(screen.queryByRole('link', { name: 'سباك' })).toBeNull();
  });
});
