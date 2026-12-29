import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

const app = new Hono();
app.use('/*', serveStatic({ root: fileURLToPath(new URL('./public', import.meta.url)) }));

serve({ fetch: app.fetch, port: Number(process.env.PORT) || 3000 }, ({ port }) => console.log(`http://localhost:${port}`));
