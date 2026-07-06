import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    isolate: false,
    globals: true,
    environment: 'node',
    setupFiles: ['./test-setup.ts'],
    include: ['**/*.test.ts', '**/*.test-d.ts'],
    typecheck: {
      enabled: true,
      checker: 'tsgo',
      include: ['**/*.test.ts', '**/*.test-d.ts'],
      exclude: ['**/*.property.test.ts'],
    },
  },
});
