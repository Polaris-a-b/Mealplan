/** usage: the caller's plan and today's pick count. POST {} -> Usage. */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { localDay, requireUser } from '../_shared/auth.ts';
// @ts-ignore: see above.
import { handle } from '../_shared/http.ts';
// @ts-ignore: see above.
import { readUsage } from '../_shared/limits.ts';
// @ts-ignore: see above.
import type { Usage } from '../_shared/types.ts';

Deno.serve(
  handle(async (req): Promise<Usage> => {
    const user = await requireUser(req);
    return await readUsage(user, localDay(req));
  }),
);
