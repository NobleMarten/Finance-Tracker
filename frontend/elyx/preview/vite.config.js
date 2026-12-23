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
        .replaceAll('stopColor="var(--qg-barLight)"', 'stopColor="#cbffff"')
        .replaceAll('stopColor="var(--qg-barMid)"', 'stopColor="#6badfc"')
        .replaceAll('stopColor="var(--qg-barEnd)"', 'stopColor="#3268e2"')
        .replaceAll('fill={isActive ? \'var(--qg-accent)\' : \'var(--qg-quiet)\'}', 'fill={isActive ? \'#8dcaff\' : \'#a1b4ce\'}')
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
