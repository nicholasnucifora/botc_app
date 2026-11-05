import { handleApi, type D1Like } from '../../server/api';

/** Every request to /api/...: see server/api.ts. */
export const onRequest = ({ request, env }: { request: Request; env: { DB: D1Like } }) =>
  handleApi(request, env.DB);
