export const APP_ENV = {
  appName: import.meta.env.VITE_APP_NAME ?? 'MarketMind AI',
  appEnv: import.meta.env.VITE_APP_ENV ?? 'development',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1').replace(
    /\/+$/,
    '',
  ),
} as const;
