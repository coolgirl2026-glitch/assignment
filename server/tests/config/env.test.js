/**
 * Tests for config/env.js: the server must refuse to start with unsafe settings.
 * Each test loads a fresh copy of the module with different environment variables.
 */
const GOOD_SECRET = 'a'.repeat(48);

function loadConfig(overrides) {
  const saved = { ...process.env };
  Object.assign(process.env, { MONGODB_URI: 'mongodb://127.0.0.1/x', JWT_SECRET: GOOD_SECRET }, overrides);
  for (const [key, value] of Object.entries(overrides)) if (value === undefined) delete process.env[key];
  try {
    let config;
    jest.isolateModules(() => {
      config = require('../../src/config/env');
    });
    return config;
  } finally {
    process.env = saved;
  }
}

describe('config/env', () => {
  test('rejects the placeholder JWT secret from .env.example', () => {
    expect(() => loadConfig({ JWT_SECRET: 'replace_with_a_long_random_string' })).toThrow(/placeholder/);
  });

  test('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => loadConfig({ JWT_SECRET: 'short' })).toThrow(/at least 32/);
  });

  test('production requires https:// frontend URLs', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', CLIENT_URL: 'http://stayfinder.example' })).toThrow(/https/);
    const config = loadConfig({ NODE_ENV: 'production', CLIENT_URL: 'https://stayfinder.example/' });
    expect(config.clientUrls).toEqual(['https://stayfinder.example']); // trailing slash removed
  });

  test('TRUST_PROXY defaults to 1 in production, 0 otherwise, and must be a small whole number', () => {
    expect(loadConfig({ NODE_ENV: 'production', CLIENT_URL: 'https://a.example', TRUST_PROXY: undefined }).trustProxy).toBe(1);
    expect(loadConfig({ TRUST_PROXY: undefined }).trustProxy).toBe(0);
    expect(loadConfig({ TRUST_PROXY: '2' }).trustProxy).toBe(2);
    expect(() => loadConfig({ TRUST_PROXY: 'yes' })).toThrow(/TRUST_PROXY/);
  });

  test('the loaded config cannot be modified at runtime', () => {
    const config = loadConfig({});
    expect(Object.isFrozen(config)).toBe(true);
  });
});
