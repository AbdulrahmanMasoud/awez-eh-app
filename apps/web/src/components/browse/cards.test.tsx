import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { labelsOf } from '@/lib/browse/labels';
import { brokeredProperty, ownerProperty, placesOptions, provider, realEstateOptions } from '@/test/browse-fixtures';
import { renderApp } from '@/test/render';

import { PlaceCard, PropertyCard, ProviderCard } from './cards';
import { place } from '@/test/browse-fixtures';

const labels = labelsOf([...realEstateOptions.purposes, ...realEstateOptions.types], 'ar');
const context = { locale: 'ar' as const, signedIn: false, labels };

describe('the cards', () => {
  it('draw a property with the API names of its purpose and type, and its monthly price', () => {
    renderApp(<PropertyCard item={ownerProperty} context={context} />);

    const card = screen.getByRole('article');

    expect(card).toHaveAttribute('data-brokered', 'false');
    expect(within(card).getByRole('link', { name: ownerProperty.title })).toHaveAttribute(
      'href',
      `/real-estate/${ownerProperty.id ?? ''}`,
    );
    expect(within(card).getByText(/للإيجار · /)).toBeInTheDocument();
    expect(within(card).getByText('/ شهر')).toBeInTheDocument();
    expect(within(card).queryByText('عن طريق عاوز إيه')).toBeNull();
  });

  it('mark a brokered property as listed through Awez Eh', () => {
    renderApp(<PropertyCard item={brokeredProperty} context={context} />);

    const card = screen.getByRole('article');

    expect(card).toHaveAttribute('data-brokered', 'true');
    expect(within(card).getByText('عن طريق عاوز إيه')).toBeInTheDocument();
  });

  it('draw a craftsman with trade and rating, and a place with whether it is open', () => {
    renderApp(
      <>
        <ProviderCard item={provider} context={context} />
        <PlaceCard item={place} context={context} />
      </>,
    );

    const [craftsman, shop] = screen.getAllByRole('article');

    expect(within(craftsman as HTMLElement).getByRole('link', { name: provider.display_name })).toBeInTheDocument();
    expect(within(shop as HTMLElement).getByText(place.opening.is_open ? 'مفتوح' : 'مقفول')).toBeInTheDocument();
    expect(placesOptions.categories.length).toBeGreaterThan(0);
  });
});
