// Runs the installer against a throwaway home folder with fake "claude" and "copilot" commands.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const LIST = `
# comment
mattpocock/skills   grilling /handoff   # comment
! https://raw.githubusercontent.com/DietrichGebert/ponytail/main/.github/copilot-instructions.md
! Keep it short.
`

function setup(list = LIST) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zażółć test-'))
  const file = (...parts) => path.join(root, ...parts)
  const write = (name, text, options) => {
    fs.mkdirSync(path.dirname(file(name)), { recursive: true })
    fs.writeFileSync(file(name), text, options)
  }
  fs.mkdirSync(file('app'))
  fs.copyFileSync(fileURLToPath(new URL('install.mjs', import.meta.url)), file('app', 'install.mjs'))
  write('app/skills.txt', list)
  write('home/.claude/skills/old/SKILL.md', 'old skill')
  write('home/.claude/skills/synced/mine/SKILL.md', 'from the claude.ai account')
  write('home/.claude/rules/mine.md', 'my rule')
  write('home/.claude/commands/mine.md', 'my command')
  write('home/.copilot/copilot-instructions.md', 'My own instructions.\n')

  // The fake commands list one plugin each and log every uninstall.
  write('bin/fake.mjs', `
    import fs from 'node:fs'
    const [cli, , action, ...rest] = process.argv.slice(2)
    if (action === 'uninstall') { fs.appendFileSync(${JSON.stringify(file('log'))}, [cli, ...rest].join(' ') + '\\n'); console.log('done') }
    else console.log(JSON.stringify(cli === 'claude'
      ? [{ id: 'junk@market', scope: 'user' }, { id: 'team@market', scope: 'project' },
         { id: 'part@builtin', scope: 'user' }, { id: 'grilling@skills-dir', scope: 'user' }]
      : [{ name: 'junk', source: 'installed' }, { name: 'base', source: 'builtin' }]))
  `)
  for (const cli of ['claude', 'copilot']) {
    write(`bin/${cli}`, `#!/bin/sh\nexec node "${file('bin', 'fake.mjs')}" ${cli} "$@"\n`, { mode: 0o755 })
    write(`bin/${cli}.cmd`, `@node "%~dp0fake.mjs" ${cli} %*\r\n`)
  }

  const key = Object.keys(process.env).find(name => name.toUpperCase() === 'PATH')
  const env = { ...process.env, HOME: file('home'), USERPROFILE: file('home'), [key]: file('bin') + path.delimiter + process.env[key] }
  return {
    install: (...args) => spawnSync(process.execPath, [file('app', 'install.mjs'), ...args], { env, encoding: 'utf8' }),
    read: name => fs.existsSync(file(name)) ? fs.readFileSync(file(name), 'utf8') : null,
    list: name => fs.existsSync(file(name)) ? fs.readdirSync(file(name)).sort() : [],
    backup: () => fs.readdirSync(file('home')).find(name => name.startsWith('skills-backup-')),
  }
}

test('installs the list and leaves everything else alone', () => {
  const pc = setup()
  const { status, stdout } = pc.install()
  assert.equal(status, 0, stdout)
  assert.match(stdout, /Not on the list:[\s\S]*old[\s\S]*claude plugin uninstall junk@market/)
  for (const folder of ['.copilot', '.agents']) assert.deepEqual(pc.list(`home/${folder}/skills`), ['grilling', 'handoff'])
  assert.deepEqual(pc.list('home/.claude/skills'), ['grilling', 'handoff', 'old', 'synced'])
  assert.match(pc.read('home/.claude/skills/handoff/SKILL.md'), /^---\r?\ndisable-model-invocation: true\n/)
  assert.doesNotMatch(pc.read('home/.claude/skills/grilling/SKILL.md'), /^disable-model-invocation/m)
  assert.match(pc.read('home/.claude/rules/always-on.md'), /Ponytail[\s\S]*Keep it short\.\n$/)
  assert.match(pc.read('home/.copilot/copilot-instructions.md'), /^My own instructions\.\n\n<!-- always-on -->[\s\S]*Keep it short\./)
  assert.equal(pc.read('home/.claude/rules/mine.md'), 'my rule')
  assert.equal(pc.read('home/.claude/commands/mine.md'), 'my command')
  assert.equal(pc.read('log'), null)

  const before = pc.read('home/.copilot/copilot-instructions.md')
  assert.equal(pc.install().status, 0)
  assert.equal(pc.read('home/.copilot/copilot-instructions.md'), before, 'a second run changes nothing')
  assert.equal(pc.backup(), undefined)
})

test('--clean moves the rest to a backup and uninstalls plugins', () => {
  const pc = setup()
  assert.equal(pc.install('--clean').status, 0)
  assert.deepEqual(pc.list('home/.claude/skills'), ['grilling', 'handoff', 'synced'])
  assert.equal(pc.read(`home/${pc.backup()}/.claude/skills/old/SKILL.md`), 'old skill')
  assert.equal(pc.read(`home/${pc.backup()}/.copilot/copilot-instructions.md`), 'My own instructions.\n')
  assert.match(pc.read('home/.copilot/copilot-instructions.md'), /^<!-- always-on -->/)
  assert.deepEqual(pc.list('home/.claude/rules'), ['always-on.md'])
  assert.equal(pc.read(`home/${pc.backup()}/.claude/rules/mine.md`), 'my rule')
  assert.deepEqual(pc.list('home/.claude/commands'), [])
  assert.equal(pc.read(`home/${pc.backup()}/.claude/commands/mine.md`), 'my command')
  assert.equal(pc.read('log'), 'claude junk@market --keep-data\ncopilot junk\n')
})

test('every skill in skills.txt still exists', () => {
  const list = fs.readFileSync(new URL('skills.txt', import.meta.url), 'utf8')
  const pc = setup(list)
  const { status, stderr } = pc.install()
  assert.equal(status, 0, stderr)
  const names = list.split('\n').filter(line => /^\w/.test(line)).flatMap(line => line.trim().split(/\s+/).slice(1))
  assert.deepEqual(pc.list('home/.agents/skills'), names.map(name => name.replace('/', '')).sort())
})

for (const [problem, list] of Object.entries({
  'a typo in a skill': 'mattpocock/skills no-such-skill',
  'a broken link': '! https://raw.githubusercontent.com/no/such/file.md',
  'a line without skills': 'mattpocock/skills',
  'shell characters': 'mattpocock/skills handoff;ls',
})) {
  test(`${problem} changes nothing`, () => {
    const pc = setup(list)
    const { status, stderr } = pc.install('--clean')
    assert.equal(status, 1)
    assert.match(stderr, /Nothing was changed/)
    assert.deepEqual(pc.list('home/.claude/skills'), ['old', 'synced'])
    assert.equal(pc.read('log'), null)
  })
}
