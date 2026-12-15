import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeDemoActor, demoActors, demoCookieName } from '../../src/lib/demo-session';

// Only the build-time server-only marker is stubbed. No provider/Auth/RLS call
// is mocked or represented as tested by these configuration unit checks.
vi.mock('server-only', () => ({}));
import { config } from '../../src/lib/server/config';
afterEach(() => vi.unstubAllEnvs());

describe('demo actor selection boundary', () => {
  it('accepts only the fixed fictional actor allowlist when demo mode is enabled', () => {
    for (const actor of demoActors) expect(activeDemoActor(actor, true)).toBe(actor);
    for (const actor of [undefined, '', 'admin', 'service_role', 'owner-review', '../../owner', 'customer\u0000']) expect(activeDemoActor(actor, true)).toBe('owner');
  });
  it('ignores any client-selected actor when demo mode is disabled', () => {
    for (const actor of demoActors) expect(activeDemoActor(actor, false)).toBe('owner');
  });
  it('uses separate server-side cookie namespaces without replacing the owner session', () => {
    expect(demoCookieName('owner')).toBeUndefined();
    const separate = demoActors.filter(actor => actor !== 'owner').map(demoCookieName);
    expect(new Set(separate).size).toBe(4);
    expect(separate.every(name => /^qf-demo-(owner_review|customer|coordinator|estimator)-auth$/.test(name ?? ''))).toBe(true);
  });
  it('cannot activate demo actors in an explicitly production service environment', () => {
    vi.stubEnv('DEMO_ENABLED', 'true'); vi.stubEnv('APP_ENV', 'production');
    expect(config().demo).toBe(false);
    expect(activeDemoActor('owner_review', config().demo)).toBe('owner');
  });
  it('requires the explicit demo flag and keeps absent provider configuration explicit', () => {
    vi.stubEnv('DEMO_ENABLED', ''); vi.stubEnv('APP_ENV', 'demo');
    vi.stubEnv('SUPABASE_URL', ''); vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', '');
    expect(config().demo).toBe(false);
    expect(config().configured).toBe(false);
    vi.stubEnv('DEMO_ENABLED', 'true');
    expect(config().demo).toBe(true);
    expect(config().configured).toBe(false);
  });
});
