import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'netlify/functions/**/*.test.js', 'netlify/function-tests/**/*.test.js'],
  },
});
