import { builtinModules } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const desktopRoot = path.dirname(fileURLToPath(import.meta.url));
const externalModules = new Set(['electron', 'better-sqlite3', ...builtinModules, ...builtinModules.map((moduleName) => `node:${moduleName}`)]);
const target = process.env.ELECTRON_BUILD_TARGET === 'preload' ? 'preload' : 'main';

export default defineConfig({
  build: {
    emptyOutDir: target === 'main',
    lib: {
      entry: path.join(desktopRoot, `electron/${target}.ts`),
      fileName: () => `${target}.cjs`,
      formats: ['cjs']
    },
    outDir: path.join(desktopRoot, 'dist/electron'),
    rollupOptions: {
      external: (id) => externalModules.has(id),
      output: {
        entryFileNames: '[name].cjs'
      }
    },
    sourcemap: true,
    target: 'node20'
  }
});
