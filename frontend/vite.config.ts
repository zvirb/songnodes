import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// See ADR-072: rely on content hashes; never append ?v= to entry script or lazy chunks reload app

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
  define: {
    '__HMR_CONFIG_NAME__': JSON.stringify('default'),
  },
  server: {
    port: 3006,
    host: true,
    cors: true,
    allowedHosts: ['alienware', 'localhost', '127.0.0.1', '.local'],
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Surrogate-Control': 'no-store',
    },
    proxy: {
      '/api/v1/graph': {
        target: 'http://localhost:8084',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api\/v1\/graph/, '/api/graph'),
      },
      '/api/graph': {
        target: 'http://localhost:8084',
        changeOrigin: true,
        secure: false,
      },
      '/api': {
        target: 'http://localhost:8082',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
        codeSplitting: {
          // See ADR-072: keep vendor codeSplitting groups first so they capture imported modules
          groups: [
            {
              name: 'pixi-vendor',
              test: /node_modules[\\/]pixi\.js[\\/]/,
            },
            {
              name: 'd3-vendor',
              test: /node_modules[\\/]d3-(force|quadtree)[\\/]/,
            },
            {
              name: 'graph-visualization',
              test: /[\\/]src[\\/]components[\\/]GraphVisualization\.tsx$/,
            },
            {
              name: 'ui-components',
              test: /[\\/]src[\\/]components[\\/](DJInterface|SetlistBuilder|StatsPanel)\.tsx$/,
            },
          ],
        },
      },
    },
    target: 'esnext',
    minify: 'oxc',
    sourcemap: true,
    chunkSizeWarningLimit: 1000,
    // See ADR-072: keep assetsInlineLimit at 0 so PIXI.js workers are not inlined
    assetsInlineLimit: 0,
  },
  worker: {
    format: 'es',
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]'
      }
    }
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'pixi.js', 'd3-force', 'd3-quadtree', 'fuse.js', 'zustand'],
    exclude: []
  },
});
