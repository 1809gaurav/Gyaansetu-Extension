const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { redactMongoUris } = require('../src/utils/redact');

const configPath = path.resolve(__dirname, '../src/config.js');

function loadConfig(overrides = {}, remove = []) {
  const env = {
    ...process.env,
    MONGODB_URI: 'mongodb://127.0.0.1:27017/gyaansetu-test',
    JWT_SECRET: 'test-jwt-secret-not-production',
    CLIENT_ORIGIN: 'https://client.example',
    VISION_API_KEY: '',
    VISION_MODEL: '',
    ...overrides
  };
  remove.forEach((name) => delete env[name]);
  return spawnSync(process.execPath, ['-e', `require(${JSON.stringify(configPath)})`], {
    cwd: os.tmpdir(),
    env,
    encoding: 'utf8',
    windowsHide: true
  });
}

describe('environment configuration', () => {
  test('exits with the required MongoDB message when MONGODB_URI is absent', () => {
    const result = loadConfig({}, ['MONGODB_URI']);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('MONGODB_URI is required. See README.');
  });

  test('rejects the insecure development JWT default', () => {
    const result = loadConfig({ JWT_SECRET: 'local-development-secret-change-me' });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('JWT_SECRET must not use the development default.');
  });

  test('requires a Gemini model when an API key is configured', () => {
    const result = loadConfig({ VISION_API_KEY: 'test-key' });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('Run npm run list-models and set VISION_MODEL.');
  });

  test('adds the loopback web origin in development', () => {
    const result = spawnSync(process.execPath, [
      '-e',
      `process.stdout.write(JSON.stringify(require(${JSON.stringify(configPath)}).clientOrigins))`
    ], {
      cwd: os.tmpdir(),
      env: {
        ...process.env,
        NODE_ENV: 'development',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/gyaansetu-test',
        JWT_SECRET: 'test-jwt-secret-not-production',
        CLIENT_ORIGIN: 'https://client.example',
        VISION_API_KEY: '',
        VISION_MODEL: ''
      },
      encoding: 'utf8',
      windowsHide: true
    });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual(['https://client.example', 'http://127.0.0.1:5173']);
  });

  test('ignores server environment secrets but allows the example file', () => {
    const gitignore = readFileSync(path.resolve(__dirname, '../../.gitignore'), 'utf8');
    expect(gitignore).toContain('**/.env');
    expect(gitignore).toContain('!**/.env.example');
  });

  test('redacts MongoDB credentials and query parameters from log messages', () => {
    const connectionString = `mongodb+srv${'://'}account:p%40ss@cluster.example/gyaansetu?token=private`;
    const message = redactMongoUris(
      `failed ${connectionString}`
    );
    expect(message).toBe('failed mongodb+srv://cluster.example/gyaansetu');
    expect(message).not.toContain('p%40ss');
    expect(message).not.toContain('private');
  });
});
