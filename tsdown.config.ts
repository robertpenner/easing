import { defineConfig } from 'tsdown';

const families = [
  'back',
  'bounce',
  'circular',
  'exponential',
  'flex',
  'force',
  'linear',
  'power',
  'sine',
  'smoothstep',
  'spring',
  'superellipse',
] as const;

const familyEntries = Object.fromEntries(
  families.map(name => [name, `src/${name}/index.ts`]),
);

export default defineConfig({
  entry: { index: 'src/index.ts', ...familyEntries },
  format: ['es', 'cjs'],
  platform: 'neutral',
  dts: true,
  sourcemap: true,
  exports: false,
  outExtensions: ({ format }) => ({
    js: format === 'cjs' ? '.cjs' : '.js',
  }),
});
