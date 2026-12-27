import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);

/** @type {import('vite').Plugin} */
export default {
  name: 'maison-standalone',
  apply: 'build',
  enforce: 'post',
  async generateBundle(_, bundle) {
    // Inline Vite's output before it hits disk so dist/index.html also works on its own.
    const page = bundle['index.html'];
    const take = url => {
      const key = url.replace(/^\.?\//, '');
      const file = bundle[key];
      if (!file) this.error(`Missing standalone asset: ${url}`);
      delete bundle[key];
      return file.type === 'chunk' ? file.code : Buffer.from(file.source).toString('utf8');
    };

    let html = page.source.replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g,
      (_, url) => `<script type="module">${take(url).replace(/<\/script/gi, '<\\/script')}</script>`);
    html = html.replace(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/g,
      (_, url) => `<style>${take(url).replace(/<\/style/gi, '<\\/style')}</style>`);
    // A data-URI icon is an embedded resource, not an external dependency.
    const external = html.replace(/<link\b[^>]*\brel="icon"[^>]*\bhref="data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+"[^>]*>/g, '');
    if (Object.keys(bundle).length !== 1 || /<(?:script|link)\b[^>]*\b(?:src|href)=/.test(external)) {
      this.error('Standalone HTML still depends on external files');
    }

    const notices = await readFile(new URL('THIRD_PARTY_NOTICES.txt', root), 'utf8');
    page.source = html.replace('</head>', () =>
      `<!-- Embedded font license and copyright:\n${notices.replaceAll('--', '—')}\n-->\n</head>`);
  },
  async writeBundle(_, bundle) {
    // Keep the historical filename usable for existing downloads and local saves.
    const html = bundle['index.html'].source;
    await Promise.all(['index.html', 'Roulette.html'].map(name => writeFile(new URL(name, root), html)));
  },
};
