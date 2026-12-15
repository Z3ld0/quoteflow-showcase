import 'server-only';

export function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  return {
    configured: Boolean(url && key),
    url: url ?? '', key: key ?? '',
    appUrl: process.env.APP_URL ?? 'http://127.0.0.1:3000',
    demo: process.env.DEMO_ENABLED === 'true' && process.env.APP_ENV !== 'production',
    production: process.env.NODE_ENV === 'production',
    service: process.env.SUPABASE_SECRET_KEY,
  };
}
