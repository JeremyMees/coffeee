import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import type { Nitro } from 'nitropack'
import {
  appShellEdgeRoute,
  appShellFallbackDenylist,
  appShellPath,
} from './shared/utils/app-shell.ts'
import { blobHost } from './shared/utils/photos.ts'
import { botEdgeRoutes } from './shared/utils/bots.ts'
import { deploymentOrigin } from './shared/utils/deployment.ts'
import {
  signedOutEdgeRoutes,
  signedOutUserEdgeRoute,
  staticPublicPaths,
} from './shared/utils/sign-in.ts'
import { z } from 'zod'

const photoHost = blobHost(process.env)
const hashedScripts = {
  prerender: true,
  ...(process.env.NODE_ENV !== 'development' && {
    security: {
      headers: { contentSecurityPolicy: { 'script-src': ["'self'"] } },
    },
  }),
}
let builtNitro: Nitro | undefined
const description = 'Your coffee shelf, and every coffee you ever bought.'

export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/a11y',
    '@nuxt/hints',
    '@nuxt/test-utils/module',
    '@nuxt/fonts',
    '@nuxt/image',
    '@vite-pwa/nuxt',
    'shadcn-nuxt',
    '@maizzle/nuxt',
    '@sentry/nuxt/module',
    'nuxt-security',
  ],

  future: { compatibilityVersion: 5 },

  compatibilityDate: '2025-07-15',

  experimental: {
    viewTransition: true,
  },

  $test: {
    runtimeConfig: {
      databaseUrl: '',
      betterAuthSecret: 'a-test-secret-that-is-long-enough-to-use',
    },
  },

  $development: {
    nitro: { experimental: { tasks: true } },
  },

  css: ['~/assets/css/main.css'],

  routeRules: {
    '/**': { ssr: false },
    [appShellPath]: { ...hashedScripts, ssr: false },
    ...Object.fromEntries(
      staticPublicPaths.map(path => [path, { ...hashedScripts, ssr: true }]),
    ),
  },

  runtimeConfig: {
    databaseUrl: z.string(),
    betterAuthSecret: z.string(),
    productionUrl: z.string().default(''),
    adminEmail: z.string().default(''),
    googleClientId: z.string().default(''),
    googleClientSecret: z.string().default(''),
    plunkApiKey: z.string().default(''),
    emailFrom: z.string().default(''),
    vapidPrivateKey: z.string().default(''),
    public: {
      siteUrl: z.string().default(deploymentOrigin(process.env)),
      vapidPublicKey: z.string().default(''),
      sentry: {
        dsn: z.string().default(''),
        environment: z
          .string()
          .default(process.env.VERCEL_ENV ?? 'development'),
      },
    },
  },

  components: [
    { path: '~/components/atoms', pathPrefix: false },
    { path: '~/components/molecules', pathPrefix: false },
    { path: '~/components/organisms', pathPrefix: false },
    { path: '~/components/templates', pathPrefix: false },
    { path: '~/components/form', pathPrefix: false },
    { path: '~/components/skeletons', pathPrefix: false },
    '~/components',
  ],

  imports: { dirs: ['types/*.ts'] },

  devtools: { enabled: true },

  sourcemap: { client: 'hidden' },

  sentry: {
    org: 'kees',
    project: 'coffeee',
    authToken: process.env.SENTRY_AUTH_TOKEN,
    release: { name: process.env.SENTRY_RELEASE },
    sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  },

  security: {
    headers: {
      contentSecurityPolicy: {
        'img-src': [
          "'self'",
          'data:',
          'blob:',
          ...(photoHost ? [`https://${photoHost}`] : []),
        ],
        'worker-src': ["'self'"],
        'upgrade-insecure-requests': Boolean(process.env.VERCEL),
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: 'strict-origin-when-cross-origin',
      strictTransportSecurity: false,
    },
    rateLimiter: false,
    xssValidator: false,
    corsHandler: false,
    removeLoggers: false,
    sri: false,
  },

  alias: {
    '#test': fileURLToPath(new URL('./test', import.meta.url)),
  },

  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        '@internationalized/date',
        '@lucide/vue',
        '@tanstack/vue-query',
        '@vueuse/core',
        'better-auth/vue',
        'class-variance-authority',
        'cn',
        'reka-ui',
        'reka-ui/date',
        'vee-validate',
        'zod/mini',
      ],
    },
  },

  nitro: {
    externals: { inline: ['xtend'] },
    vercel: {
      config: {
        routes: [
          ...botEdgeRoutes(),
          ...signedOutEdgeRoutes(),
          signedOutUserEdgeRoute(),
          appShellEdgeRoute(),
        ] as never,
      },
    },
    storage: {
      photos: { driver: 'fs', base: './.data/photos' },
    },
    typescript: {
      tsConfig: {
        include: [
          '../test/unit/server/**/*',
          '../test/unit/shared/**/*',
          '../test/support/**/*',
        ],
      },
    },
  },

  typescript: {
    tsConfig: {
      include: ['../test/unit/app/**/*', '../test/fixtures/**/*'],
    },
  },

  image: {
    provider: process.env.VERCEL ? 'vercel' : 'none',
    domains: photoHost ? [photoHost] : [],
  },

  maizzle: {
    content: ['app/emails/*.vue'],
    components: { source: ['app/emails/components'] },
    css: { base: 'app/emails' },
    static: { source: [] },
    plaintext: true,
  },

  shadcn: {
    prefix: '',
    componentDir: '~/components/ui',
  },

  fonts: {
    defaults: { subsets: ['latin', 'latin-ext'] },
    families: [
      { name: 'Inter', weights: [400, 600, 700], styles: ['normal'] },
      { name: 'Space Mono', weights: [400, 700], styles: ['normal'] },
    ],
  },

  pwa: {
    registerType: 'autoUpdate',
    client: { registerPlugin: true, installPrompt: true },
    manifest: {
      name: 'Coffeee',
      short_name: 'Coffeee',
      description,
      theme_color: '#fffaf5',
      background_color: '#fffaf5',
      display: 'standalone',
      start_url: '/',
      icons: [
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        {
          src: '/maskable-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
        {
          src: '/monochrome-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'monochrome',
        },
      ],
      share_target: {
        action: '/share',
        method: 'GET',
        params: { title: 'title', text: 'text', url: 'url' },
      },
      shortcuts: [
        {
          name: 'Add coffee',
          short_name: 'Add coffee',
          url: '/?add=coffee',
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          ],
        },
        {
          name: 'Notifications',
          short_name: 'Notifications',
          url: '/notifications',
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          ],
        },
      ],
    },
    workbox: {
      globPatterns: ['**/*.{js,css,woff2,png,svg,ico}'],
      globIgnores: ['og-image.png'],
      additionalManifestEntries: [
        { url: appShellPath, revision: randomUUID() },
      ],
      navigateFallback: appShellPath,
      navigateFallbackDenylist: appShellFallbackDenylist,
      importScripts: ['/sw-push.js'],
      runtimeCaching: [
        {
          urlPattern: ({ request, url }) =>
            request.mode === 'navigate' && !url.pathname.startsWith('/api/'),
          handler: 'NetworkFirst',
          options: { cacheName: 'pages', networkTimeoutSeconds: 3 },
        },
      ],
    },
  },

  app: {
    viewTransition: 'always',
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      title: 'Coffeee',
      htmlAttrs: { lang: 'en' },
      meta: [
        {
          name: 'viewport',
          content: 'width=device-width, initial-scale=1, viewport-fit=cover',
        },
        { name: 'description', content: description },
        { name: 'theme-color', content: '#fffaf5' },
        { name: 'apple-mobile-web-app-title', content: 'Coffeee' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
      ],
    },
  },

  hooks: {
    'nitro:init': nitro => {
      builtNitro = nitro
    },
    'nuxt-security:prerenderedHeaders': headers => {
      const shell = builtNitro?.options.vercel?.config?.routes?.find(
        route => 'dest' in route && route.dest === appShellPath,
      )

      if (shell) Object.assign(shell, { headers: headers[appShellPath] })
    },
    close: nuxt => {
      const analyze = nuxt.options.build.analyze
      const analyzing =
        analyze === true || (typeof analyze === 'object' && analyze.enabled)

      if (
        !nuxt.options.dev &&
        !nuxt.options.test &&
        !nuxt.options._prepare &&
        !analyzing
      ) {
        process.exit(0)
      }
    },
  },
})
