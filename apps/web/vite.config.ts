import { execSync } from 'node:child_process';
import path from 'path';
import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import tailwindcss from '@tailwindcss/vite';
import { visualizer } from 'rollup-plugin-visualizer';

import { countTests } from './build/count-tests';

const repositoryRoot = path.resolve(__dirname, '../..');

function readBuildCommit(): string {
  const pagesCommit = process.env.CF_PAGES_COMMIT_SHA;

  if (pagesCommit) {
    return pagesCommit.slice(0, 7);
  }

  try {
    return execSync('git rev-parse --short HEAD', {
      cwd: repositoryRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig(() => {
  const testCount = countTests(repositoryRoot);
  const plugins: PluginOption[] = [
    tanstackRouter({
      target: 'react',
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
  ];

  if (process.env.ANALYZE === 'true') {
    plugins.push(
      visualizer({
        filename: 'stats.html',
        projectRoot: repositoryRoot,
        title: 'retroterminal-portfolio bundle',
        template: 'treemap',
        gzipSize: true,
        brotliSize: true,
        open: process.env.CI !== 'true',
      }),
    );
  }

  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: 'http://localhost:8080',
          rewrite: (requestPath) => requestPath.replace(/^\/api/, ''),
        },
      },
    },
    plugins,
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    define: {
      'import.meta.env.VITE_BUILD_COMMIT': JSON.stringify(readBuildCommit()),
      'import.meta.env.VITE_BUILD_DATE': JSON.stringify(new Date().toISOString().slice(0, 10)),
      'import.meta.env.VITE_TEST_COUNT': JSON.stringify(
        testCount === null ? '' : String(testCount),
      ),
    },
  };
});
