import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

const app = new Hono();

// Local gallery of every screen; it must not exist in production.
if (process.env.NODE_ENV !== 'production') {
  const root = fileURLToPath(new URL('./preview', import.meta.url));
  app.get('/preview', serveStatic({ root, path: 'index.html' }));
  app.get('/preview/stage', async c => {
    const page = await readFile(new URL('./public/index.html', import.meta.url), 'utf8');
    return c.html(page.replace('/app/main.js', '/preview/stage.js'));
  });
  app.use('/preview/*', serveStatic({ root, rewriteRequestPath: path => path.slice('/preview'.length) }));
}
app.get('/vendor/gsap.min.js', async c =>
  c.body(await readFile(new URL('./node_modules/gsap/dist/gsap.min.js', import.meta.url)), 200, { 'Content-Type': 'text/javascript; charset=utf-8' }));
app.use('/*', serveStatic({ root: fileURLToPath(new URL('./public', import.meta.url)) }));

serve({ fetch: app.fetch, port: Number(process.env.PORT) || 3000 }, ({ port }) => console.log(`http://localhost:${port}`));
