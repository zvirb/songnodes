#!/usr/bin/env node


import { existsSync, mkdirSync, cpSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, '..');
const distDir = resolve(projectRoot, 'dist');
const publicDir = resolve(projectRoot, 'public');

async function build() {
  console.log('🚀 Starting Enhanced Visualization Service build...');
  
  try {
    if (!existsSync(distDir)) {
      mkdirSync(distDir, { recursive: true });
      console.log('✅ Created dist directory');
    }
    
    if (existsSync(publicDir)) {
      const assetsDir = resolve(distDir, 'public');
      cpSync(publicDir, assetsDir, { recursive: true });
      console.log('✅ Copied public assets');
    }
    
    console.log('✅ Build completed successfully!');
    console.log(`📦 Output directory: ${distDir}`);
    
  } catch (error) {
    console.error('❌ Build failed:', error);
    process.exit(1);
  }
}

if (process.argv[1] === __filename) {
  build();
}

export default build;