// See ADR-073: SwiftShader Chromium flags keep WebGL rendering deterministic without a GPU
export const CHROMIUM_GL_ARGS = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--force-color-profile=srgb',
];
