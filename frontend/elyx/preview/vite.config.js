import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const local = name => fileURLToPath(new URL(name, import.meta.url))

// This build is isolated from the app. Keep React and npm packages external so
// the canvas uses its own React runtime and the project's installed libraries.
export default defineConfig({
  publicDir: false,
  envFile: false,
  esbuild: { jsx: 'automatic' },
  plugins: [{
    name: 'elyx-svg-colors',
    enforce: 'pre',
    transform(source, id) {
      // SVG presentation attributes in Elyx do not resolve CSS custom properties.
      if (id !== local('../../src/components/Stats.jsx')) return
      return source
        .replaceAll('stopColor="var(--chart-top)"', 'stopColor="#3f63d0"')
        .replaceAll('stopColor="var(--chart-bottom)"', 'stopColor="#8fb0f0"')
        .replaceAll('stroke="var(--text-secondary)"', 'stroke="currentColor"')
        .replaceAll('stroke="var(--text-tertiary)"', 'stroke="#9ca2b1"')
        .replaceAll('fill="var(--text-tertiary)"', 'fill="#5c657c"')
        .replaceAll("'var(--bg-elevated)' : isActive", "'#f1f3f7' : isActive")
    },
  }],
  resolve: {
    alias: [
      { find: '../api/api', replacement: local('data.js') },
      { find: '@/context/AuthContext', replacement: local('static.js') },
      { find: './magicui/number-ticker', replacement: local('static.js') },
      { find: '../hooks/useReducedMotion', replacement: local('static.js') },
      { find: '../utils/format', replacement: local('static.js') },
      { find: '@', replacement: local('../../src') },
    ],
  },
  build: {
    lib: { entry: local('Screens.jsx'), formats: ['es'], fileName: () => 'screens.js' },
    outDir: 'elyx/generated',
    emptyOutDir: false,
    minify: false,
    rollupOptions: {
      external: id => !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('@/') && !id.startsWith('\0'),
      output: {
        // Scope the demo clock to this module. Elyx itself freezes time on Jan 1.
        banner: "import { PreviewDate as Date } from '../preview/clock.js'",
      },
    },
  },
})
