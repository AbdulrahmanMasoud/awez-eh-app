/**
 * The addresses other parts of the system use, and where they live on this site. The API names
 * screens by its own paths (a notification's `route`, the share pages' "open in the app"), the
 * backend's public pages use short ones (`/p/{id}`) and section names; this site's pages have
 * their own (`/real-estate/{id}`). One table serves `next.config.ts`'s permanent redirects and
 * the sitemap's mapping (`sitePathOf`). No imports: `next.config.ts` loads this file as is.
 */

const uuid = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
/**
 * A district's slug in the backend's index pages (`residential-1`, `industrial-zone`): words
 * joined by a hyphen, with a letter a UUID never has (g to z), which keeps it apart from a
 * place's id under `/places/`, and a hyphen, which keeps any other word (`/places/nope`) a
 * "not found".
 */
const slug = '(?:[a-z0-9]*[g-z][a-z0-9]*-[a-z0-9-]*|[a-z0-9-]*-[a-z0-9]*[g-z][a-z0-9-]*)';

export interface Rule {
  /** In Next.js's path syntax: `:name` or `:name(regex)`. */
  readonly source: string;
  readonly destination: string;
}

export const redirectRules: readonly Rule[] = [
  // Listings, by the API's paths and the share pages' letters.
  { source: `/properties/:id(${uuid})`, destination: '/real-estate/:id' },
  { source: `/p/:id(${uuid})`, destination: '/real-estate/:id' },
  { source: `/providers/:id(${uuid})/reviews`, destination: '/me/provider/reviews' },
  { source: `/providers/:id(${uuid})`, destination: '/services/:id' },
  { source: `/c/:id(${uuid})`, destination: '/services/:id' },
  { source: `/s/:id(${uuid})`, destination: '/places/:id' },
  { source: `/used-items/:id(${uuid})`, destination: '/used/:id' },
  { source: `/u/:id(${uuid})`, destination: '/used/:id' },
  // Screens a notification names that this site shows elsewhere.
  { source: `/me/provider/urgent/:id(${uuid})`, destination: '/me/provider/urgent' },
  { source: `/reports/:id(${uuid})`, destination: '/me' },
  // The backend's index pages: the section's list (the site's district pages go by id).
  { source: '/properties-for-rent', destination: '/real-estate?purpose=rent' },
  { source: `/properties-for-rent/:district(${slug})`, destination: '/real-estate?purpose=rent' },
  { source: '/properties-for-sale', destination: '/real-estate?purpose=sale' },
  { source: `/properties-for-sale/:district(${slug})`, destination: '/real-estate?purpose=sale' },
  { source: '/craftsmen', destination: '/services' },
  { source: `/craftsmen/:district(${slug})`, destination: '/services' },
  { source: '/used-items', destination: '/used' },
  { source: `/used-items/:district(${slug})`, destination: '/used' },
  { source: `/places/:district(${slug})`, destination: '/places' },
];

/** The rules as Next.js wants them. */
export function siteRedirects(): { source: string; destination: string; permanent: true }[] {
  return redirectRules.map((rule) => ({ ...rule, permanent: true }));
}

const parameter = /:([a-z]+)(\(((?:[^()]|\([^()]*\))*)\))?/g;

function matcherOf(source: string): RegExp {
  const pattern = source.replace(
    parameter,
    (_whole, name: string, _group, regex?: string) => `(?<${name}>${regex ?? '[^/]+'})`,
  );

  return new RegExp(`^${pattern}$`);
}

const matchers = redirectRules.map((rule) => ({ test: matcherOf(rule.source), destination: rule.destination }));

/**
 * Where a path of the API or the backend's pages lives on this site: the same path when no rule
 * moves it. The query of a destination is kept.
 */
export function sitePathOf(path: string): string {
  for (const { test, destination } of matchers) {
    const found = test.exec(path);

    if (found !== null) {
      return destination.replace(/:([a-z]+)/g, (_whole, name: string) => found.groups?.[name] ?? '');
    }
  }

  return path;
}
