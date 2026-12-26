import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, runnerImport, type Plugin } from 'vite';


const here = dirname(fileURLToPath(import.meta.url));
const RENDERER = '/src/pages/render.ts';
type Renderer = typeof import('./src/pages/render.ts');
type OgModule = typeof import('./src/pages/og.ts');

/** /things-to-do/<slug>/, /visa/<slug>/, /visa/, /travel-map/ and /destinations/ (trailing slash optional). */
const PAGE_URL = /^\/((?:things-to-do\/[a-z0-9-]+)|(?:visa\/[a-z0-9-]+)|(?:where-to-go\/[a-z]+)|visa|where-to-go|travel-map|destinations)\/?$/;

/**
 * Destination pages. In `npm run dev` they are rendered on request; in
 * `npm run build` every page is written to dist/ as a static HTML file,
 * with sitemap.xml and robots.txt.
 */
function destinationPages(): Plugin[] {
  const dev: Plugin = {
    name: 'worldrouter:pages-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const url = new URL(req.url ?? '/', 'http://localhost');
          const load = () => server.ssrLoadModule(RENDERER) as Promise<Renderer>;

          if (url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml') {
            const mod = await load();
            const text = url.pathname === '/robots.txt' ? mod.robotsTxt() : mod.sitemapXml();
            if (text === undefined) return next();
            res.setHeader('Content-Type', url.pathname.endsWith('.xml') ? 'application/xml' : 'text/plain');
            return res.end(text);
          }

          const match = PAGE_URL.exec(url.pathname);
          if (!match) return next();
          if (!url.pathname.endsWith('/')) {
            res.statusCode = 301;
            res.setHeader('Location', `${url.pathname}/${url.search}`);
            return res.end();
          }
          const mod = await load();
          const page = mod.renderPath(`${match[1]}/`);
          if (!page) return next();
          const template = readFileSync(resolve(server.config.root, 'destination.html'), 'utf-8');
          const html = await server.transformIndexHtml(url.pathname, mod.fillTemplate(template, page));
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(html);
        } catch (err) {
          next(err);
        }
      });
    },
  };

  const build: Plugin = {
    name: 'worldrouter:pages-build',
    apply: 'build',
    async writeBundle(options) {
      const outDir = options.dir ?? resolve(here, 'dist');
      const templatePath = resolve(outDir, 'destination.html');
      if (!existsSync(templatePath)) return;
      // Loaded through Vite (not imported at the top) so the app code stays out of the config bundle.
      const { module: r } = await runnerImport<Renderer>(RENDERER, { root: here, configFile: false, logLevel: 'error' });
      const { allPaths, fillTemplate, homeShareTags, ogCards, renderPath, robotsTxt, sitemapXml } = r;
      const template = readFileSync(templatePath, 'utf-8');
      if (!template.includes('<!--wr:body-->')) throw new Error('destination.html lost its <!--wr:body--> marker during the build');

      const paths = allPaths();
      for (const path of paths) {
        const page = renderPath(path);
        if (!page) throw new Error(`No page for ${path}`);
        // Built asset URLs are relative to the site root ("./assets/…"); point them up from the page's folder.
        const up = '../'.repeat(path.split('/').filter(Boolean).length);
        const html = fillTemplate(template.replace(/(\s(?:src|href))="\.\//g, `$1="${up}`), page);
        const file = resolve(outDir, path, 'index.html');
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, html);
      }
      rmSync(templatePath);

      // The globe page's link-preview tags.
      const indexPath = resolve(outDir, 'index.html');
      writeFileSync(indexPath, readFileSync(indexPath, 'utf-8').replace('<!--wr:og-->', () => homeShareTags()));

      // Link-preview images, one per page (things-to-do/rome/og.png…). Drawn once and
      // cached by content, so later builds only redraw the ones that changed.
      const started = Date.now();
      const { module: og } = await runnerImport<OgModule>('/src/pages/og.ts', { root: here, configFile: false, logLevel: 'error' });
      const { Resvg } = await import('@resvg/resvg-js');
      const sharp = (await import('sharp')).default;
      const cacheDir = resolve(here, 'node_modules/.cache/og-images');
      mkdirSync(cacheDir, { recursive: true });
      const winFonts = ['segoeui.ttf', 'segoeuib.ttf', 'seguibl.ttf'].map((f) => `C:/Windows/Fonts/${f}`);
      const font = winFonts.every((f) => existsSync(f))
        ? { loadSystemFonts: false, fontFiles: winFonts, defaultFontFamily: 'Segoe UI' }
        : { loadSystemFonts: true, defaultFontFamily: 'Segoe UI' };
      const cards = ogCards();
      let drawn = 0;
      for (const card of cards) {
        const svg = og.ogSvg(card);
        const cached = resolve(cacheDir, `${createHash('sha1').update(svg).digest('hex')}.png`);
        if (!existsSync(cached)) {
          const raw = new Resvg(svg, { font }).render().asPng();
          writeFileSync(cached, await sharp(raw).png({ palette: true, quality: 90, effort: 7 }).toBuffer());
          drawn++;
        }
        const file = resolve(outDir, card.file);
        mkdirSync(dirname(file), { recursive: true });
        copyFileSync(cached, file);
      }
      this.info(`${cards.length} link-preview images (${drawn} drawn, ${cards.length - drawn} from cache) in ${((Date.now() - started) / 1000).toFixed(1)}s`);

      writeFileSync(resolve(outDir, 'robots.txt'), robotsTxt());
      const sitemap = sitemapXml();
      if (sitemap) writeFileSync(resolve(outDir, 'sitemap.xml'), sitemap);
      this.info(`wrote ${paths.length} destination pages${sitemap ? ' and sitemap.xml' : ' (set siteUrl in src/config.ts to get a sitemap)'}`);
    },
  };

  return [dev, build];
}

export default defineConfig({
  // Relative asset paths, so the built site works on any host or sub-folder
  // (Netlify, Vercel, Cloudflare Pages, GitHub Pages, plain web hosting).
  base: './',
  plugins: [destinationPages()],
  build: {
    // The globe chunk (three.js + globe.gl, ~580 kB gzipped) is loaded lazily after first paint.
    chunkSizeWarningLimit: 2200,
    rolldownOptions: {
      input: {
        main: resolve(here, 'index.html'),
        destination: resolve(here, 'destination.html'),
      },
    },
  },
});
