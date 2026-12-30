import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

describe('static bilingual discovery', () => {
  for (const [file, language, url, hub, other] of [
    ['index.html', 'ja', 'https://guitartoolbox.site/fretboard/', 'https://guitartoolbox.site/', 'https://guitartoolbox.site/fretboard/en/'],
    ['en/index.html', 'en', 'https://guitartoolbox.site/fretboard/en/', 'https://guitartoolbox.site/en/', 'https://guitartoolbox.site/fretboard/'],
  ]) {
    it(file + ' is discoverable before JavaScript runs', () => {
      const html = readFileSync(resolve(file), 'utf8');
      expect(html).toContain('<html lang="' + language + '">');
      expect(html).toContain('rel="canonical" href="' + url + '"');
      const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)]
        .map((match) => [match[1], match[2]]);
      expect(alternates).toEqual([
        ['ja', 'https://guitartoolbox.site/fretboard/'],
        ['en', 'https://guitartoolbox.site/fretboard/en/'],
        ['x-default', 'https://guitartoolbox.site/fretboard/en/'],
      ]);
      const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
      expect(json).toBeDefined();
      expect(JSON.parse(json!)).toMatchObject({
        '@type': 'WebApplication', name: 'Guitar Fretboard Trainer',
        url, inLanguage: language, applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any', offers: { price: '0' },
      });
      expect(html).toContain('<a href="' + hub + '"');
      expect(html).toContain('<a href="' + other + '"');
      // トップの静的な説明セクション（JavaScript の前に読める見出しと本文）
      const intro = html.match(/<section class="fretboard-intro"[\s\S]*?<\/section>/)?.[0];
      expect(intro).toBeDefined();
      expect(html.indexOf(intro!)).toBeGreaterThan(html.indexOf('<div id="root"></div>'));
      expect([...intro!.matchAll(/<h1[\s>]/g)]).toHaveLength(1);
      const text = [...intro!.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => m[1].replace(/<[^>]+>/g, '')).join('');
      if (language === 'en') {
        expect(intro).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
      } else {
        expect(text.length).toBeGreaterThanOrEqual(350);
        expect(text.length).toBeLessThanOrEqual(600);
      }
    });
  }

  it('generates eight bilingual sitemap URLs with three reciprocal language links each', async () => {
    const generator = await import(pathToFileURL(resolve('scripts/generate-sitemap.mjs')).href);
    const xml: string = generator.renderSitemap();
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const all = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]);
    expect(all).toHaveLength(41);
    const guide = all.filter((entry) => entry.includes('/guides/'));
    expect(guide).toEqual(['memorize-fretboard', 'chord-changes', 'pentatonic'].map((slug) =>
      expect.stringContaining(`<loc>https://guitartoolbox.site/fretboard/guides/${slug}/</loc>`)));
    for (const entry of guide) expect(entry).not.toContain('xhtml:link');
    expect(xml).not.toContain('/fretboard/en/guides/');
    // コード別の押さえ方も日本語だけ。存在しない英語版の URL と hreflang は出さない。
    const chords = all.filter((entry) => entry.includes('/chords/'));
    expect(chords.map((entry) => entry.match(/<loc>([^<]+)<\/loc>/)?.[1])).toEqual(
      ['f', 'g', 'c', 'd', 'a', 'e', 'b', 'am', 'dm', 'em', 'bm', 'f-sharp-minor', 'c7', 'g7', 'd7', 'a7', 'e7', 'b7', 'cmaj7', 'am7', 'dsus4', 'asus4', 'cadd9', 'gadd9', 'c9', 'e9', 'bdim', 'ddim', 'c-over-e', 'g-over-b'].map((slug) => `https://guitartoolbox.site/fretboard/chords/${slug}/`));
    for (const entry of chords) expect(entry).not.toContain('xhtml:link');
    expect(xml).not.toContain('/fretboard/en/chords/');
    const urls = all.filter((entry) => !entry.includes('/guides/') && !entry.includes('/chords/'));
    expect(urls).toHaveLength(8);
    const pages = ['', '', 'ear-training/', 'ear-training/', 'scales/c-major/', 'scales/c-major/', 'scales/dorian/', 'scales/dorian/'];
    urls.forEach((entry, i) => {
      const page = pages[i];
      const loc = i % 2 === 0 ? `fretboard/${page}` : `fretboard/en/${page}`;
      expect(entry).toContain(`<loc>https://guitartoolbox.site/${loc}</loc>`);
      expect([...entry.matchAll(/<xhtml:link /g)]).toHaveLength(3);
      expect(entry).toContain(`hreflang="ja" href="https://guitartoolbox.site/fretboard/${page}"`);
      expect(entry).toContain(`hreflang="en" href="https://guitartoolbox.site/fretboard/en/${page}"`);
      expect(entry).toContain(`hreflang="x-default" href="https://guitartoolbox.site/fretboard/en/${page}"`);
    });
  });
});

describe.runIf(existsSync(resolve('dist/fretboard/index.html')))('built bilingual PWA', () => {
  it('emits both entry points, the English manifest, shared precache, and sitemap', () => {
    for (const page of ['index.html', 'en/index.html']) {
      const html = readFileSync(resolve('dist/fretboard', page), 'utf8');
      const expected = 'https://guitartoolbox.site/fretboard/' + (page.startsWith('en/') ? 'en/' : '');
      expect(html).toContain('rel="canonical" href="' + expected + '"');
      expect([...html.matchAll(/rel="manifest"/g)]).toHaveLength(1);
      expect([...html.matchAll(/<section class="fretboard-intro"[\s\S]*?<h1[\s>]/g)]).toHaveLength(1);
    }
    const manifest = JSON.parse(readFileSync(resolve('dist/fretboard/en/manifest.webmanifest'), 'utf8'));
    expect(manifest).toMatchObject({ lang: 'en', start_url: '/fretboard/en/', id: '/fretboard/en/', scope: '/fretboard/' });
    expect(manifest.description).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
    for (const icon of manifest.icons) expect(icon.src).toMatch(/^\/fretboard\/[^/]+$/);
    const sw = readFileSync(resolve('dist/fretboard/sw.js'), 'utf8');
    expect(sw).toContain('en/index.html');
    expect(sw).toContain('en/manifest.webmanifest');
    const precached = [...sw.matchAll(/url:"([^"]+)"/g)].map((entry) => entry[1]);
    expect(precached).toContain('manifest.webmanifest');
    expect(new Set(precached).size).toBe(precached.length);
    expect(sw).toContain('/^drill$/');
    expect(sw).toContain('/^chord$/');
    const sitemap = readFileSync(resolve('dist/fretboard/sitemap.xml'), 'utf8');
    expect([...sitemap.matchAll(/<url>/g)]).toHaveLength(41);
    expect([...sitemap.matchAll(/<xhtml:link /g)]).toHaveLength(24);
    for (const slug of ['memorize-fretboard', 'chord-changes', 'pentatonic']) {
      const guide = readFileSync(resolve(`dist/fretboard/guides/${slug}/index.html`), 'utf8');
      expect([...guide.matchAll(/<h1[\s>]/g)]).toHaveLength(1);
      expect(guide).toContain(`rel="canonical" href="https://guitartoolbox.site/fretboard/guides/${slug}/"`);
      expect(guide).not.toContain('hreflang=');
    }
  });
});
