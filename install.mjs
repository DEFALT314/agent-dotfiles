#!/usr/bin/env node
// Installs the skills from skills.txt and offers to clear out everything else.
// Run it again to update. With --clean it clears out without asking.

import { execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'

const home = os.homedir()
const folders = ['.claude', '.copilot', '.agents'].map(name => path.join(home, name, 'skills'))
const claudeRules = path.join(home, '.claude', 'rules', 'always-on.md')
const copilotRules = path.join(home, '.copilot', 'copilot-instructions.md')
const block = /<!-- always-on -->[\s\S]*<!-- \/always-on -->/
const backup = path.join(home, `skills-backup-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-'))
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }))

const exists = file => Boolean(fs.lstatSync(file, { throwIfNoEntry: false })) // also true for broken links
const read = file => exists(file) ? fs.readFileSync(file, 'utf8') : ''
const children = dir => fs.existsSync(dir) ? fs.readdirSync(dir).map(name => path.join(dir, name)) : []

function fail(message) {
  console.error(`${message} Nothing was changed.`)
  process.exit(1)
}

function run(command, cwd) {
  try {
    return execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text)
}

function moveToBackup(file) {
  if (!exists(file)) return
  const target = path.join(backup, path.relative(home, file))
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.renameSync(file, target)
}

function sameFiles(a, b) {
  const list = dir => fs.readdirSync(dir, { recursive: true }).sort()
    .filter(file => fs.statSync(path.join(dir, file)).isFile())
  return fs.existsSync(b) && list(a).join() === list(b).join()
    && list(a).every(file => fs.readFileSync(path.join(a, file)).equals(fs.readFileSync(path.join(b, file))))
}

// 1. Fetch everything into a temporary folder. A typo or a lost connection stops here.
console.log('Fetching skills...')
const rules = []
for (const line of read(new URL('skills.txt', import.meta.url)).split(/\r?\n/)) {
  const [source, ...entries] = line.replace(/(^|\s)#.*/, '').split(/\s+/).filter(Boolean)
  if (!source) continue
  if (source === '!') {
    const rule = entries.join(' ')
    const page = rule.startsWith('https://') && await fetch(rule).catch(() => ({ ok: false }))
    if (page && !page.ok) fail(`Could not get ${rule}.`)
    rules.push(page ? (await page.text()).trim() : rule)
    continue
  }
  if (!entries.length || [source, ...entries].some(word => !/^[\w./-]+$/.test(word))) fail(`Can't read "${line}".`)
  const names = entries.map(entry => entry.replace(/^\//, ''))
  run(`npx -y skills@latest add ${source} --skill ${names.join(' ')} -a claude-code --copy --no-lockfile -y`, tmp)
  for (const entry of entries) {
    const file = path.join(tmp, '.claude', 'skills', entry, 'SKILL.md')
    if (!exists(file)) fail(`Could not get ${entry} from ${source}.`)
    if (!entry.startsWith('/')) continue
    const text = read(file).replace(/^disable-model-invocation:.*\r?\n/m, '')
    fs.writeFileSync(file, text.replace(/^---\r?\n/, '$&disable-model-invocation: true\n'))
  }
}

// 2. Offer to clear out what the list doesn't mention. "synced" comes from the claude.ai account.
const skills = children(path.join(tmp, '.claude', 'skills'))
const keep = ['synced', ...skills.map(skill => path.basename(skill))]
const others = [
  ...folders.flatMap(children).filter(file => !keep.includes(path.basename(file)) && !/[\\/]\.[^\\/]+$/.test(file)),
  ...children(path.dirname(claudeRules)).filter(file => file !== claudeRules),
  ...children(path.join(home, '.claude', 'commands')),
  ...children(path.join(home, '.copilot', 'instructions')),
]
if (read(copilotRules).replace(block, '').trim()) others.push(copilotRules)
const plugins = ['claude', 'copilot'].flatMap(cli => JSON.parse(run(`${cli} plugin list --json`) || '[]')
  .filter(plugin => plugin.scope === 'user' || plugin.source === 'installed')
  .filter(plugin => !/@(builtin|skills-dir)$/.test(plugin.id)) // part of Claude Code, or a skill folder
  .map(plugin => `${cli} plugin uninstall ${plugin.id ? `${plugin.id} --keep-data` : plugin.name}`))

if (others.length || plugins.length) {
  console.log('\nNot on the list:')
  for (const item of [...others.map(file => file.replace(home, '~')), ...plugins]) console.log(`  ${item}`)
  let clean = process.argv.includes('--clean')
  if (!clean && process.stdin.isTTY) {
    const prompt = createInterface({ input: process.stdin, output: process.stdout })
    clean = /^y/i.test(await prompt.question('\nMove the files to a backup and uninstall the plugins? [y/N] '))
    prompt.close()
  }
  if (clean) {
    others.forEach(moveToBackup)
    for (const command of plugins) if (run(command) === null) console.log(`Failed: ${command}`)
  }
}

// 3. Install.
for (const folder of folders) {
  for (const skill of skills) {
    const target = path.join(folder, path.basename(skill))
    if (sameFiles(skill, target)) continue
    moveToBackup(target)
    await fs.promises.cp(skill, target, { recursive: true })
  }
}
const mine = read(copilotRules).replace(block, '').trim()
write(claudeRules, `${rules.join('\n\n')}\n`)
write(copilotRules, `${mine && `${mine}\n\n`}<!-- always-on -->\n${rules.join('\n\n')}\n<!-- /always-on -->\n`)

console.log(`\nInstalled ${skills.length} skills and ${rules.length} rules. Restart your agent to load them.`)
if (exists(backup)) console.log(`Backup: ${backup.replace(home, '~')}`)
