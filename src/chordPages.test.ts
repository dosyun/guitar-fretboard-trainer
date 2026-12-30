import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

type Fret = number | 'x';
interface Form { id: string; frets: Fret[] }
interface Chord { slug: string; name: string; bass?: string; tones: { name: string; degree: string }[]; forms: Form[]; related: { name: string; frets: Fret[] }[] }

const SLUGS = ['f', 'g', 'c', 'd', 'a', 'e', 'b', 'am', 'dm', 'em', 'bm', 'f-sharp-minor', 'c7', 'g7', 'd7', 'a7', 'e7', 'b7', 'cmaj7', 'am7', 'dsus4', 'asus4', 'cadd9', 'gadd9', 'c9', 'e9', 'bdim', 'ddim', 'c-over-e', 'g-over-b'];

const load = async () => ({
  data: await import(pathToFileURL(resolve('scripts/chord-pages/chords.mjs')).href) as { CHORDS: Chord[] },
  generator: await import(pathToFileURL(resolve('scripts/generate-chord-pages.mjs')).href) as {
    renderChordPages: () => { slug: string; path: string; html: string }[];
  },
});

// 生成スクリプトとは別に、開放弦の音（6弦→1弦: E A D G B E）から鳴る音を数える。
const OPEN_PC = [4, 9, 2, 7, 11, 4];
const PC: Record<string, number> = {
  C: 0, 'C♯': 1, D: 2, 'D♯': 3, 'E♭': 3, E: 4, F: 5, 'F♯': 6, G: 7, 'G♯': 8, 'A♭': 8, A: 9, 'B♭': 10, B: 11,
};
const pcAt = (index: number, fret: Fret) => (fret === 'x' ? null : (OPEN_PC[index] + fret) % 12);

// 押さえ方ごとに、6弦→1弦で鳴る音（手で数えた期待値。'-' は鳴らさない弦）。
const EXPECTED: Record<string, string> = {
  'f full-barre': 'F C F A C F',
  'f two-string-barre': '- - F A C F',
  'f thumb': 'F - F A C F',
  'g three-finger-a': 'G B D G B G',
  'g three-finger-b': 'G B D G B G',
  'g four-finger': 'G B D G D G',
  'c open': '- C E G C E',
  'd open': '- - D A D F♯',
  'd index-barre': '- - D A D F♯',
  'f FM7': '- - F A C E',
  'f Fadd9': '- - F A C G',
  'g G7': 'G B D G B F',
  'g GM7': 'G B D G B F♯',
  'c CM7': '- C E G B E',
  'c C7': '- C E B♭ C E',
  'c Cadd9': '- C E G D E',
  'd Dsus4': '- - D A D G',
  'd Dsus2': '- - D A D E',
  'd D7': '- - D A C F♯',
  'd DM7': '- - D A C♯ F♯',
  'a open': '- A E A C♯ E',
  'a A7': '- A E G C♯ E',
  'a Asus2': '- A E A B E',
  'e open': 'E B E G♯ B E',
  'e E7': 'E B D G♯ B E',
  'e Esus4': 'E B E A B E',
  'b full-barre': '- B F♯ B D♯ F♯',
  'b B7': '- B F♯ A D♯ F♯',
  'bm full-barre': '- B F♯ B D F♯',
  'bm short': '- - F♯ B D F♯',
  'bm Bm7': '- B F♯ A D F♯',
  'f-sharp-minor full-barre': 'F♯ C♯ F♯ A C♯ F♯',
  'f-sharp-minor short': '- - F♯ A C♯ F♯',
  'f-sharp-minor F♯m7': 'F♯ C♯ E A C♯ F♯',
  'am open': '- A E A C E',
  'dm open': '- - D A D F',
  'em open': 'E B E G B E',
  'am Am7': '- A E G C E',
  'dm Dm7': '- - D A C F',
  'em Em7': 'E B E G D E',
  'em Em(add9)': 'E B E G B F♯',
  'c7 open': '- C E B♭ C E',
  'g7 open': 'G B D G B F',
  'd7 open': '- - D A C F♯',
  'a7 open': '- A E G C♯ E',
  'e7 open': 'E B D G♯ B E',
  'b7 open': '- B D♯ A B F♯',
  'cmaj7 open': '- C E G B E',
  'am7 open': '- A E G C E',
  'dsus4 main': '- - D A D G',
  'asus4 main': '- A E A D E',
  'cadd9 main': '- C E G D E',
  'gadd9 main': 'G B D A B G',
  'c9 main': '- C E B♭ D -',
  'e9 main': '- E G♯ D F♯ -',
  'bdim main': '- B F B D -',
  'ddim main': '- - D A♭ D F',
  'c-over-e main': 'E C E G C E',
  'g-over-b main': '- B D G D G',
};

describe('chord pages (/fretboard/chords/<slug>/)', () => {
  it('every form and related chord sounds the hand-counted notes', async () => {
    const { data } = await load();
    const checked: string[] = [];
    for (const chord of data.CHORDS) {
      const shapes = [...chord.forms.map((f) => [f.id, f.frets] as const), ...chord.related.map((r) => [r.name, r.frets] as const)];
      for (const [id, frets] of shapes) {
        const key = `${chord.slug} ${id}`;
        const expected = EXPECTED[key]?.split(' ');
        expect(expected, key).toBeDefined();
        expect(frets.map((fret, index) => pcAt(index, fret)), key)
          .toEqual(expected!.map((name) => (name === '-' ? null : PC[name])));
        checked.push(key);
      }
    }
    expect(checked.sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it('matches every article with the same shape and notes on the interactive board', async () => {
    const { CHORD_STUDIES } = await import('./data/chordStudy');
    const { data } = await load();
    expect(CHORD_STUDIES).toHaveLength(data.CHORDS.length);
    for (const chord of data.CHORDS) {
      const study = CHORD_STUDIES.find((item) => item.slug === chord.slug);
      expect(study?.name).toBe(chord.name);
      expect(study?.frets).toEqual(chord.forms[0].frets);
      expect(study?.tones).toEqual(chord.tones.map((tone) => tone.name));
    }
  });

  it('distinguishes theoretical seventh tones from the fifth omitted in the C7 voicing', async () => {
    const { data, generator } = await load();
    const sevenths = data.CHORDS.slice(12, 20);
    expect(sevenths).toHaveLength(8);
    for (const chord of sevenths) expect(chord.tones).toHaveLength(4);
    const c7 = sevenths.find((chord) => chord.slug === 'c7')!;
    expect(c7.tones.map((tone) => tone.name)).toEqual(['C', 'E', 'G', 'B♭']);
    expect(c7.forms[0].frets).toEqual(['x', 3, 2, 3, 1, 0]);
    const html = generator.renderChordPages().find((page) => page.slug === 'c7')!.html;
    expect(html).toContain('5度の G を省略');
    expect(html).not.toContain('A♯');
    expect(html).toContain('実際に鳴る音の種類は C・E・B♭ の3種類');
  });

  it('committed HTML matches the generator output', async () => {
    const { generator } = await load();
    const pages = generator.renderChordPages();
    expect(pages.map((page) => page.slug)).toEqual(SLUGS);
    for (const page of pages) {
      // core.autocrlf で CRLF に変わったチェックアウトでも比べられるよう、改行をそろえる。
      expect(readFileSync(resolve(page.path), 'utf8').replace(/\r\n/g, '\n'), `${page.path} is stale: run node scripts/generate-chord-pages.mjs`).toBe(page.html);
    }
  });

  it('each page is a Japanese-only static page with one h1 and links to the other chords', async () => {
    const { generator } = await load();
    for (const page of generator.renderChordPages()) {
      const { html, slug } = page;
      const url = `https://guitartoolbox.site/fretboard/chords/${slug}/`;
      expect(html).toContain('<html lang="ja">');
      expect([...html.matchAll(/<h1[\s>]/g)]).toHaveLength(1);
      expect(html).toContain(`rel="canonical" href="${url}"`);
      expect(html).not.toContain('hreflang=');
      expect(html).not.toContain('[NEED');
      expect(html).not.toContain('src="/src/');
      expect([...html.matchAll(/<svg class="diagram"/g)].length).toBeGreaterThan(0);
      for (const other of SLUGS.filter((s) => s !== slug)) {
        expect(html).toContain(`href="/fretboard/chords/${other}/"`);
      }
      for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        expect(() => JSON.parse(match[1])).not.toThrow();
      }
    }
  });

  it('shows the correct major or minor quality and semitones for every chord', async () => {
    const { data, generator } = await load();
    const semitones: Record<string, number> = { R: 0, 9: 2, '♭3': 3, 3: 4, 4: 5, '♭5': 6, 5: 7, '♭7': 10, 7: 11 };
    const minorRoots: Record<string, string> = { am: 'A', dm: 'D', em: 'E', bm: 'B', 'f-sharp-minor': 'F♯' };
    for (const chord of data.CHORDS) {
      const rootPc = PC[chord.tones[0].name];
      for (const tone of chord.tones) {
        expect((PC[tone.name] - rootPc + 12) % 12, `${chord.name} ${tone.name}`)
          .toBe(semitones[tone.degree]);
      }
    }
    for (const { slug, html } of generator.renderChordPages()) {
      if (['c7', 'g7', 'd7', 'a7', 'e7', 'b7', 'cmaj7', 'am7'].includes(slug)) {
        expect(html).toContain('の4つの音でできています。');
        const seventh = slug === 'cmaj7' ? '長7度' : '短7度';
        expect(html).toContain(`<td>${seventh}</td>`);
      } else if (minorRoots[slug]) {
        expect(html).toContain(`（${minorRoots[slug]}マイナー）`);
        expect(html).toMatch(/<td>短3度<\/td><td class="num">3<\/td>/);
        expect(html).not.toContain(`${slug[0].toUpperCase()}mメジャー`);
      } else if (SLUGS.indexOf(slug) < 20) {
        expect(html).toContain(`（${slug.toUpperCase()}メジャー）`);
        expect(html).toMatch(/<td>長3度<\/td><td class="num">4<\/td>/);
      }
    }
  });

  it('links directly to each first diagram and the matching trainer chord', async () => {
    const { data, generator } = await load();
    for (const page of generator.renderChordPages()) {
      const chord = data.CHORDS.find((item) => item.slug === page.slug)!;
      expect(page.html).toContain(`href="#${chord.forms[0].id}">指板図を見る</a>`);
      expect(page.html).toContain(`id="${chord.forms[0].id}"`);
      expect(page.html).toContain(`class="button" href="/fretboard/?chord=${page.slug}">${chord.name}を指板トレーナーで見る</a>`);
      const switcher = page.html.match(/<nav class="chord-switch"[\s\S]*?<\/nav>/)?.[0];
      expect(switcher).toBeDefined();
      expect([...switcher!.matchAll(/<a /g)]).toHaveLength(SLUGS.length - 1);
      expect(switcher).toContain(`<span aria-current="page">${chord.name}</span>`);
    }
    const guide = readFileSync(resolve('guides/memorize-fretboard/index.html'), 'utf8');
    for (const slug of SLUGS) expect(guide).toContain(`href="/fretboard/chords/${slug}/"`);
  });

  it('states ninth omissions, diminished thirds and the actual lowest note of each slash chord', async () => {
    const { data, generator } = await load();
    const pages = generator.renderChordPages();
    for (const [slug, fifth] of [['c9', 'G'], ['e9', 'B']]) {
      const html = pages.find((p) => p.slug === slug)!.html;
      expect(html).toContain(`5度 ${fifth} を省略`);
      expect(html).toContain('<td>9度</td><td class="num">14</td>');
    }
    for (const slug of ['bdim', 'ddim']) {
      const chord = data.CHORDS.find((c) => c.slug === slug)!;
      expect(chord.tones.map((t) => t.degree)).toEqual(['R', '♭3', '♭5']);
      expect(pages.find((p) => p.slug === slug)!.html).toContain('三和音');
    }
    for (const slug of ['c-over-e', 'g-over-b']) {
      const chord = data.CHORDS.find((c) => c.slug === slug)!;
      const midis = chord.forms[0].frets.flatMap((fret, i) => fret === 'x' ? [] : [fret + [40, 45, 50, 55, 59, 64][i]]);
      expect(Math.min(...midis) % 12).toBe(PC[chord.bass!]);
    }
  });

  it('describes Em with six sounding strings and no muted-string instructions', async () => {
    const { generator } = await load();
    const em = generator.renderChordPages().find((page) => page.slug === 'em')!.html;
    expect(em).toContain('このページの形には、鳴らさない弦がありません。');
    expect(em).toContain('全6本の音が出ることを確かめます。');
    expect(em).not.toContain('鳴らさない弦を鳴らしてしまったとき');
    expect(em).not.toContain('× は鳴らさない弦です。');
  });
});

describe.runIf(existsSync(resolve('dist/fretboard/index.html')))('built chord pages', () => {
  it('emits every chord page with its canonical URL', () => {
    for (const slug of SLUGS) {
      const html = readFileSync(resolve('dist/fretboard/chords', slug, 'index.html'), 'utf8');
      expect(html).toContain(`rel="canonical" href="https://guitartoolbox.site/fretboard/chords/${slug}/"`);
      expect(html).toContain('href="/fretboard/favicon.svg"');
    }
  });
});
