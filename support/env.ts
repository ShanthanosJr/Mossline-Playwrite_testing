/**
 * Central place for environment-driven settings.
 *
 * Safety guard: the suite creates accounts and places (simulated) orders, so it
 * refuses to run against any host that is not explicitly allow-listed. This
 * keeps production data out of reach unless someone opts in deliberately.
 */
const SAFE_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

export interface Target {
  baseURL: string;
  port: number;
  startLocalServer: boolean;
  user: TestUser;
}

export function testUser(): TestUser {
  return {
    name: process.env.TEST_USER_NAME ?? 'Demo Shopper',
    email: process.env.TEST_USER_EMAIL ?? 'demo@commerceqa.test',
    password: process.env.TEST_USER_PASSWORD ?? 'Demo@12345',
  };
}

export function resolveTarget(): Target {
  const port = Number(process.env.PORT ?? 4173);
  const explicitURL = process.env.BASE_URL?.trim();
  const baseURL = (explicitURL || `http://localhost:${port}`).replace(/\/$/, '');

  const { hostname } = new URL(baseURL);
  const extraHosts = (process.env.ALLOWED_TEST_HOSTS ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);
  const isAllowed =
    SAFE_HOSTS.includes(hostname) || hostname.endsWith('.localhost') || hostname.endsWith('.test') || extraHosts.includes(hostname);

  if (!isAllowed) {
    throw new Error(
      `CommerceQA refuses to run against "${hostname}". Add it to ALLOWED_TEST_HOSTS only if it is a ` +
        'dedicated test/staging environment — never production.',
    );
  }

  return { baseURL, port, startLocalServer: !explicitURL, user: testUser() };
}
