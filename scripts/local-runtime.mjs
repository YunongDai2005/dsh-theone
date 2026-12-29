import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import semver from 'semver'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { spawnSync, spawn } from 'node:child_process'

export const root = fileURLToPath(new URL('../',import.meta.url))
const { engines } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
if (existsSync(join(root,'.env'))) process.loadEnvFile(join(root,'.env'))
export const localRoot = process.env.THEONE_LOCAL_ROOT || join(homedir(),'.dsh-theone')
export const home = join(localRoot,'home')
const data = join(localRoot,'data')
mkdirSync(data,{recursive:true})
export const env = {...process.env,DSH_HOME:home,
  THEONE_DATABASE_PATH:process.env.THEONE_DATABASE_PATH || join(data,'contexts.db'),
  THEONE_ROUTER_MODE:process.env.THEONE_ROUTER_MODE || 'llm',
  DEEPSEEK_API_KEY:process.env.DEEPSEEK_API_KEY || process.env.THEONE_ROUTER_API_KEY,
}
const cli = process.env.DSH_BIN || 'dsh'
const prefix = cli.endsWith('.js') || cli.endsWith('.mjs') ? [cli] : []
const command = prefix.length ? process.execPath : cli
export function run(args) {
  const result = spawnSync(command,[...prefix,...args],{cwd:root,env,stdio:'inherit'})
  if (result.error) throw new Error('无法启动 DSH，请先安装 @deepseek-ai/dsh，或设置 DSH_BIN。')
  if (result.status !== 0) throw new Error(`DSH 命令失败（${result.status}）`)
}
export function checkRuntime() {
  if (!semver.satisfies(process.versions.node, engines.node)) throw new Error('TheOne 需要 Node.js ' + engines.node)
  const version = spawnSync(command,[...prefix,'--version'],{cwd:root,env,encoding:'utf8'})
  if (version.error || version.status !== 0) throw new Error('无法启动 DSH，请检查 DSH_BIN 和 DSH 所需的 Node.js 版本。')
  if (!semver.satisfies(version.stdout.trim(), engines.dsh, { includePrerelease: true }))
    throw new Error('需要兼容的 DSH 版本 ' + engines.dsh)
}
export function start(args) {
  const child = spawn(command,[...prefix,...args],{cwd:root,env,stdio:'inherit'})
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>child.kill(signal))
  child.on('error',()=>{console.error('DSH 启动失败');process.exitCode=1})
  child.on('exit',code=>{process.exitCode=code??0})
}
