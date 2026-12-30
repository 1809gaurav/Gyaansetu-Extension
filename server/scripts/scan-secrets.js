const { spawnSync } = require('node:child_process');
const { readdirSync, readFileSync, statSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const textExtensions = new Set([
  '.cjs', '.css', '.html', '.js', '.json', '.jsx', '.md', '.mjs', '.ts', '.tsx', '.txt', '.yaml', '.yml'
]);
const findings = [];

function isEnvironmentFile(filePath) {
  const base = path.basename(filePath);
  return base === '.env' || (base.startsWith('.env.') && base !== '.env.example');
}

function collectWorkspaceFiles(directory, results = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist' || entry.name === 'coverage') continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collectWorkspaceFiles(fullPath, results);
    else if (!isEnvironmentFile(fullPath) && (textExtensions.has(path.extname(entry.name).toLowerCase()) || entry.name === '.gitignore')) {
      results.push(path.relative(root, fullPath));
    }
  }
  return results;
}

function trackedFiles() {
  const result = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', windowsHide: true });
  if (result.status === 0) {
    const files = result.stdout.split('\0').filter(Boolean);
    for (const filePath of files.filter(isEnvironmentFile)) {
      findings.push({ relativePath: filePath, description: 'Environment file is tracked and must be ignored' });
    }
    return files.filter((filePath) => !isEnvironmentFile(filePath));
  }
  return collectWorkspaceFiles(root);
}

function scanFile(relativePath) {
  const fullPath = path.join(root, relativePath);
  let content;
  try {
    if (statSync(fullPath).size > 5_000_000) return;
    content = readFileSync(fullPath, 'utf8');
  } catch {
    return;
  }
  if (content.includes('\u0000')) return;

  const checks = [
    ['MongoDB URI containing credentials', /mongodb(?:\+srv)?:\/\/[^/\s:@]+:[^/@\s]+@/i],
    ['Google API key', /\bAIza[0-9A-Za-z_-]{20,}\b/],
    ['Long key assigned to a key/token/secret/password variable', /\b(?:const|let|var)\s+(?:[A-Za-z_$][\w$]*[_-])?(?:api|access|auth|jwt|vision|gemini|elevenlabs|secret|private)?[_-]?(?:key|token|secret|password)\w*\s*=\s*(['"`])[^'"`\r\n]{20,}\1/i],
    ['Long key assigned to a key/token/secret/password property', /\b(?:api[_-]?key|access[_-]?token|secret|password)\b\s*:\s*(['"`])[^'"`\r\n]{20,}\1/i]
  ];
  for (const [description, pattern] of checks) {
    if (pattern.test(content)) findings.push({ relativePath, description });
  }
}

for (const filePath of trackedFiles()) scanFile(filePath);

if (findings.length) {
  for (const finding of findings) process.stderr.write(`FAIL ${finding.relativePath}: ${finding.description}.\n`);
  process.exitCode = 1;
} else {
  process.stdout.write('PASS No hard-coded MongoDB credentials or API keys found in scanned tracked/workspace files.\n');
}
