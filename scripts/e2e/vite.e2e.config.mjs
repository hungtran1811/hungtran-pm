import baseConfig from '../../vite.config.js';

/** Separate port and dependency cache so the e2e server never disturbs `npm run dev`. */
export default async (env) => {
  const base = typeof baseConfig === 'function' ? await baseConfig(env) : baseConfig;
  return {
    ...base,
    cacheDir: 'node_modules/.vite-e2e',
    server: { ...(base.server || {}), port: 5180, strictPort: true },
  };
};
