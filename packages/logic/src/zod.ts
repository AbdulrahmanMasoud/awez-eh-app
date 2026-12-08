import { z } from 'zod';

/*
 * Zod, set up once for every schema here. `jitless`: Zod otherwise probes `new Function` to
 * compile faster parsers, which the website's content security policy refuses (and reports) as
 * `eval` (BUILD_PLAN W8). The schemas are small; the plain parser is fast enough.
 */
z.config({ jitless: true });

export { z };
