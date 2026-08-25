import { APP_VERSION } from '../project-data';

export const dynamic = 'force-static';

export function GET() {
  return Response.json(
    { status: 'ok', service: 'color-toolbox', version: APP_VERSION },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
