import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import semver from 'semver'

const root = fileURLToPath(new URL('../', import.meta.url))
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const archive = join(root, '.dsh-test', `dsh-theone-${pkg.version}.tgz`)
const latest = pkg.devDependencies['@deepseek-ai/dsh-agent-loop']
const npmCli = process.env.npm_execpath ?? (process.platform === 'win32'
  ? join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js') : undefined)

// The package is installed outside the checkout so a missing peer can never
// resolve from the build tree. Only install services exercised by the fixtures.
const versions = ['0.2.0-rc.2', '0.2.1-rc.2', '0.2.2-rc.1', '0.2.2-rc.5', '0.3.0-rc.5', '0.4.0-rc.1', latest]
async function checkHost(version, upgradePath, baseline = false) {
  if (!semver.satisfies(version, pkg.engines.dsh, { includePrerelease: true }))
    throw new Error(`engines.dsh excludes tested host ${version}`)
  console.log(baseline ? '\nWriting a compressed topic with the published 0.4.7 plugin'
    : `\nTesting packed ${pkg.name}@${pkg.version} with DSH ${version}`)
  const host = await mkdtemp(join(tmpdir(), 'theone-host-compat-'))
  try {
    const services = ['agent', 'agent-default-model', 'agent-loop', 'llm', 'scope', 'session',
      'session-persistence-jsonl', 'session-projection', 'session-query', 'session-query-sqlite', 'system-prompt', 'tools']
    const tests = ['branch', 'controls', 'dsh-router', 'mirror', 'streaming'].map(name => `tests/${name}.test.ts`)
    if (version.startsWith('0.2.2-')) services.push('tool-executor-native')
    if (!version.startsWith('0.2.')) services.push('session-store', 'session-data-persisted', 'tool-registry-native')
    if (version.startsWith('0.2.2-') || !version.startsWith('0.2.')) tests.push('tests/compat/tool-admission.test.mjs')
    if (version === latest) {
      services.push('storage', 'storage-domain', 'storage-json', 'workspace', 'user-questions')
      tests.push('tests/project-folder.test.ts', 'tests/dialogue.test.ts')
    }
    const dependencies = Object.fromEntries(services.map(service => [`@deepseek-ai/dsh-${service}`, version]))
    dependencies.tsx = pkg.devDependencies.tsx
    await writeFile(join(host, 'package.json'), JSON.stringify({ name: 'theone-host-compat-test', private: true, type: 'module', dependencies }))
    for (const file of ['fixtures/contexts.json', 'tests/harness.ts', 'tests/compat/upgrade.mjs', ...tests]) {
      await mkdir(dirname(join(host, file)), { recursive: true })
      await cp(join(root, file), join(host, file))
    }
    await mkdir(join(host, 'src'))
    await writeFile(join(host, 'src/index.ts'), "export { default } from 'dsh-theone'\n")
    for (const name of ['llm-router', 'host-compat', 'workspace-folders', 'dialogue', 'routing-bindings', 'routing-policy', 'store']) {
      await writeFile(join(host, 'src', name + '.ts'), `export * from '../node_modules/dsh-theone/dist/${name}.js'\n`)
    }
    const install = ['install', '--ignore-scripts', '--no-audit', '--no-fund', baseline ? 'dsh-theone@0.4.7' : archive]
    const options = { cwd: host, stdio: 'inherit' }
    execFileSync(npmCli ? process.execPath : 'npm', npmCli ? [npmCli, ...install] : install, options)
    if (!baseline) execFileSync(process.execPath, ['--import', 'tsx', '--test', ...tests], options)
    if (baseline || version === latest)
      execFileSync(process.execPath, ['--import', 'tsx', 'tests/compat/upgrade.mjs', upgradePath, baseline ? 'save' : 'resume'], options)
  } finally {
    await rm(host, { recursive: true, force: true })
  }
}

const upgradePath = await mkdtemp(join(tmpdir(), 'theone-host-upgrade-'))
try {
  await checkHost('0.2.2-rc.1', upgradePath, true)
  for (const version of new Set(versions)) await checkHost(version, upgradePath)
} finally {
  await rm(upgradePath, { recursive: true, force: true })
}
