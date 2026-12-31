import { copyFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { localizeSource } from './src/i18n/source'
import { dictionary } from './src/i18n'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const measurementId = loadEnv(mode, process.cwd(), 'VITE_GA_MEASUREMENT_ID')
    .VITE_GA_MEASUREMENT_ID?.trim()

  return {
    base: '/fretboard/',
    build: {
      outDir: 'dist/fretboard',
      rolldownOptions: {
        input: {
          ja: resolve('index.html'),
          en: resolve('en/index.html'),
          earTrainingJa: resolve('ear-training/index.html'),
          earTrainingEn: resolve('en/ear-training/index.html'),
          scaleCMajorJa: resolve('scales/c-major/index.html'),
          scaleDorianJa: resolve('scales/dorian/index.html'),
          scaleCMajorEn: resolve('en/scales/c-major/index.html'),
          scaleDorianEn: resolve('en/scales/dorian/index.html'),
          courseJa: resolve('course/index.html'),
          chordChangesGuideJa: resolve('guides/chord-changes/index.html'),
          pentatonicGuideJa: resolve('guides/pentatonic/index.html'),
          memorizeGuideJa: resolve('guides/memorize-fretboard/index.html'),
          // コード別の押さえ方（scripts/generate-chord-pages.mjs の生成物）
          ...Object.fromEntries(['f', 'g', 'c', 'd', 'a', 'e', 'b', 'am', 'dm', 'em', 'bm', 'f-sharp-minor', 'c7', 'g7', 'd7', 'a7', 'e7', 'b7', 'cmaj7', 'am7', 'dsus4', 'asus4', 'cadd9', 'gadd9', 'c9', 'e9', 'bdim', 'ddim', 'c-over-e', 'g-over-b'].map((slug) => [`chord_${slug}`, resolve(`chords/${slug}/index.html`)])),
        },
      },
    },
    plugins: [
      {
        name: 'fretboard-ui-language',
        enforce: 'pre',
        transform(source, id) {
          const path = id.split('?')[0].replaceAll('\\', '/');
          if (!path.includes('/src/') || path.includes('/i18n/') || path.endsWith('.test.ts') || !/\.tsx?$/.test(path)) return;
          const localized = localizeSource(source, path);
          for (const key of localized.messages) {
            if (!(key in dictionary.en)) this.error(`Missing English UI text in ${path}: ${key}`);
          }
          return localized.code === source ? undefined : { code: localized.code, map: null };
        },
      } satisfies Plugin,
      {
        name: 'fretboard-worker-assets',
        apply: 'build',
        buildStart() {
          // 旧ビルドのルート index.html を含め、ビルド成果物だけを消す。
          rmSync(resolve('dist'), { recursive: true, force: true })
        },
        writeBundle() {
          // Workers は assets.directory の直下で _headers を読む。
          copyFileSync(resolve('public/_headers'), resolve('dist/_headers'))
          rmSync(resolve('dist/fretboard/_headers'), { force: true })
        },
      } satisfies Plugin,
      ...(measurementId ? [{
        name: 'fretboard-analytics',
        apply: 'build' as const,
        transformIndexHtml() {
          return [{
            tag: 'script',
            attrs: { src: '/fretboard/analytics.js', defer: true },
            injectTo: 'head' as const,
          }]
        },
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'analytics.js',
            source: `(() => {
  const measurementId = ${JSON.stringify(measurementId)};
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  // ?internal=1 で印を付けた運営者のブラウザでは gtag/js を読み込まない（送信されない）。?internal=0 で印を消す。
  // 印は localStorage の gt_internal で、ハブ・/theory/ と同じオリジンなので、どのページで付けても除外される。
  let internal = false;
  try {
    const params = new URLSearchParams(location.search);
    if (params.get('internal') === '1') localStorage.setItem('gt_internal', '1');
    if (params.get('internal') === '0') localStorage.removeItem('gt_internal');
    internal = localStorage.getItem('gt_internal') === '1';
  } catch {
    // localStorage が使えない環境では印を読まず、通常どおり計測する
  }
  if (internal) return;
  window.gtag('js', new Date());
  window.gtag('config', measurementId);
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(measurementId);
  document.head.appendChild(script);
})();\n`,
          })
        },
      } satisfies Plugin] : []),
      react(),
      VitePWA({
        // prompt: 新版検知時にトーストで明示更新（autoUpdateの「旧版を掴む」混乱を回避）
        registerType: 'prompt',
        scope: '/fretboard/',
        filename: 'sw.js',
        // app-icon.svg から各サイズ（pwa/maskable/apple-touch/favicon）を生成・head注入
        pwaAssets: {
          image: 'public/app-icon.svg',
          preset: 'minimal-2023',
        },
        manifest: {
          name: 'Guitar Fretboard Trainer',
          short_name: 'Fretboard',
          description: 'ギター指板の音名・度数を反射で覚える練習トレーナー',
          lang: 'ja',
          theme_color: '#121315',
          background_color: '#121315',
          display: 'standalone',
          id: '/fretboard/',
          start_url: '/fretboard/',
          scope: '/fretboard/',
        },
        workbox: {
          cacheId: 'gft-fretboard',
          // 未知の URL はオンライン・オフラインともアプリへ置き換えない。
          navigateFallback: null,
          // 各ディレクトリの専用 HTML に解決し、言語と各機能の URL を保つ。
          // 下の globPatterns ですべての専用 HTML を precache に含める。
          directoryIndex: 'index.html',
          ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^day$/, /^from$/, /^chord$/, /^drill$/, /^practice$/, /^lesson$/, /^preset$/, /^routine$/, /^report$/],
          // フォントも同梱(woff2)なので precache に含まれオフライン対応。外部フォント取得なし。
          // 日本語版の manifest はプラグインが自動登録する。二重登録で precache が止まらないよう英語版だけを指定。
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}', 'en/manifest.webmanifest'],
        },
      }),
      {
        name: 'fretboard-english-pwa',
        enforce: 'post',
        transformIndexHtml: {
          order: 'post',
          handler(html) {
            if (!html.includes('<html lang="en">')) return html;
            return html.replace(/<link\b[^>]*\brel=["']manifest["'][^>]*>/g, '')
              .replace('</head>', '<link rel="manifest" href="/fretboard/en/manifest.webmanifest" /></head>');
          },
        },
        generateBundle(_options, bundle) {
          const asset = bundle['manifest.webmanifest'];
          if (!asset || asset.type !== 'asset') this.error('Japanese manifest is missing');
          const source = typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source);
          const manifest = JSON.parse(source) as { icons: { src: string; [key: string]: unknown }[] };
          this.emitFile({
            type: 'asset',
            fileName: 'en/manifest.webmanifest',
            source: JSON.stringify({
              ...manifest,
              name: 'Guitar Fretboard Trainer',
              short_name: 'Fretboard',
              description: 'Learn guitar fretboard notes and intervals with timed practice and a weakness heatmap.',
              lang: 'en',
              id: '/fretboard/en/',
              start_url: '/fretboard/en/',
              scope: '/fretboard/',
              icons: manifest.icons.map((icon) => ({
                ...icon, src: new URL(icon.src, 'https://guitartoolbox.site/fretboard/').pathname,
              })),
            }),
          });
        },
      } satisfies Plugin,
    ],
  }
})
