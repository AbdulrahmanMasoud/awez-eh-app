import { createTranslator } from '@awez/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { type AreaSetup, areaSetup } from '@/components/browse/area-config';
import { ListScreen } from '@/components/browse/list-screen';
import { type Area, areas } from '@/lib/browse/areas';
import { type SearchParams, listState } from '@/lib/browse/filters';

import { viewer } from './browse';

export interface ListPageProps {
  readonly searchParams: Promise<SearchParams>;
}

export interface DistrictPageProps extends ListPageProps {
  readonly params: Promise<{ id: string }>;
}

function districtOf(setup: AreaSetup, id: string): { value: string; label: string } {
  const district = setup.districts.find((entry) => entry.value === id);

  // A district the API does not list is not a page: no empty index for any number typed.
  if (district === undefined) {
    notFound();
  }

  return district;
}

/**
 * An area's list, or one district of it. The plain list is the page search engines see; any
 * filter, order, page or map is the same page narrowed, so it says `noindex` and points to it.
 */
export async function listMetadata(area: Area, props: ListPageProps, districtId?: string): Promise<Metadata> {
  const { locale } = await viewer();
  const t = createTranslator(locale);
  const state = listState(area, await props.searchParams);
  const areaTitle = t(areas[area].titleKey);
  let path: string = areas[area].path;
  let title = areaTitle;
  let description = t(areas[area].descriptionKey);

  if (districtId !== undefined) {
    const district = districtOf(await areaSetup(area, locale), districtId);

    path = `${path}/district/${district.value}`;
    title = t('browse.areaInDistrict', { area: areaTitle, district: district.label });
    description = t('browse.areaInDistrictBody', { area: areaTitle, district: district.label });
  }

  const narrowed = state.filtered || state.view === 'map' || state.values.cursor !== undefined;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path },
    ...(narrowed ? { robots: { index: false, follow: true } } : {}),
  };
}

export async function ListPage({
  area,
  props,
  districtId,
}: {
  area: Area;
  props: ListPageProps;
  districtId?: string;
}): Promise<ReactNode> {
  const { locale, signedIn } = await viewer();
  const t = createTranslator(locale);
  const params = await props.searchParams;
  const setup = await areaSetup(area, locale);

  if (districtId === undefined) {
    return (
      <ListScreen
        area={area}
        state={listState(area, params)}
        setup={setup}
        locale={locale}
        signedIn={signedIn}
        path={areas[area].path}
        title={t(areas[area].titleKey)}
      />
    );
  }

  const district = districtOf(setup, districtId);
  const own = listState(area, params);
  // The district narrows the API's query; the page's own links and "clear" do not carry it.
  const state = {
    ...listState(area, { ...params, district_id: district.value }),
    values: own.values,
    filtered: own.filtered,
  };

  return (
    <ListScreen
      area={area}
      state={state}
      setup={setup}
      locale={locale}
      signedIn={signedIn}
      path={`${areas[area].path}/district/${district.value}`}
      title={t('browse.areaInDistrict', { area: t(areas[area].titleKey), district: district.label })}
      fixed={['district_id']}
    />
  );
}
