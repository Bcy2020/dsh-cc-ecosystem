// W4 Setup coverage: the explicit DSH command runs in the selected session,
// respects the CC trigger matcher, and only forwards additionalContext.

import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { apply } from '../src/index.js'
import { WIRED_EVENTS, parseHooksConfig } from '../src/parse.js'

function makeProject(setupGroups) {
  const cwd = mkdtempSync(join(tmpdir(), 'cc-hooks-w4-'))
  mkdirSync(join(cwd, '.git'))
  mkdirSync(join(cwd, '.claude', 'hooks'), { recursive: true })
  writeFileSync(join(cwd, '.claude', 'hooks', 'hooks.json'), JSON.stringify({ hooks: { Setup: setupGroups } }))
  return cwd
}

function makeAgent(cwd, id) {
  const injected = []
  return {
    session: { header: { id, cwd }, events: [], append() {} },
    inject(message) { injected.push(message) },
    _injected: injected,
  }
}

async function harness(run, options = {}) {
  const ctx = new Context()
  const warnings = []
  let command
  let registrationCount = 0
  ctx.logger = { info() {}, warn: (message) => warnings.push(String(message)), error() {}, debug() {} }
  ctx.provide('shell', { resolve: (request) => request, run })
  ctx.provide('commands', {
    register(definition) {
      registrationCount += 1
      command = definition
      return () => { command = undefined }
    },
  })
  apply(ctx, { enableGlobal: false, enableWatch: false, shellDialect: 'posix', ...options })
  // Cordis inject fibers start asynchronously after their required services
  // become visible, just as they do when the host loads the plugin.
  await new Promise((resolve) => setTimeout(resolve, 0))
  return { ctx, warnings, get command() { return command }, get registrationCount() { return registrationCount } }
}

function hookResult(event, additionalContext, extra = {}) {
  return JSON.stringify({
    hookSpecificOutput: {
      hookEventName: event,
      ...(additionalContext === undefined ? {} : { additionalContext }),
    },
    ...extra,
  })
}

test('Setup is wired, supports only the official non-http handler types, and registers through Cordis', async () => {
  assert.ok(WIRED_EVENTS.includes('Setup'))
  const parsed = parseHooksConfig({ hooks: { Setup: [{ hooks: [{ type: 'http', url: 'https://example.com' }] }] } })
  assert.equal(parsed.skipped.length, 1)
  assert.equal(parsed.skipped[0].type, 'http')

  const project = makeProject([])
  const h = await harness(async () => ({ exitCode: 0, stdout: { text: '' }, stderr: { text: '' } }))
  try {
    assert.equal(typeof h.command?.handler, 'function', 'commands.register receives the plugin definition')
    assert.equal(h.registrationCount, 1, 'one command registration is installed per plugin instance')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('/cc-setup defaults to init and passes selected session payload/context exactly once', async () => {
  const project = makeProject([
    { matcher: 'init', hooks: [{ type: 'command', command: 'setup-init' }] },
    { matcher: 'maintenance', hooks: [{ type: 'command', command: 'setup-maintenance' }] },
  ])
  const runs = []
  const h = await harness(async (request) => {
    const payload = JSON.parse(request.stdin)
    runs.push({ command: request.command, payload })
    const context = payload.trigger === 'init' ? 'Init context for this workspace.' : 'Maintenance context for this workspace.'
    return { exitCode: 0, stdout: { text: hookResult('Setup', context) }, stderr: { text: '' } }
  })
  const agent = makeAgent(project, 'setup-init-session')
  try {
    const result = await h.command.handler({ agent, rawInput: '' })
    assert.equal(result.kind, 'success')
    assert.match(result.text, /Setup hooks ran/)
    assert.match(result.text, /additional context was added/)
    assert.equal(runs.length, 1)
    assert.equal(runs[0].command, 'setup-init')
    assert.deepEqual(runs[0].payload, {
      session_id: 'setup-init-session',
      transcript_path: '',
      cwd: project,
      hook_event_name: 'Setup',
      trigger: 'init',
    })
    assert.equal(agent._injected.length, 1)
    assert.equal(agent._injected[0].role, 'user')
    assert.equal(agent._injected[0].source.kind, 'cc-hooks')
    assert.equal(
      agent._injected[0].content[0].text,
      '<system-reminder source="Claude Code Setup Hook">\nInit context for this workspace.\n</system-reminder>',
    )
    assert.deepEqual(h.warnings, [], 'the protocol neutral decision does not trigger an ignored-output warning')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('/cc-setup maintenance uses the maintenance matcher; invalid and absent sessions do not run hooks', async () => {
  const project = makeProject([
    { matcher: 'init', hooks: [{ type: 'command', command: 'setup-init' }] },
    { matcher: 'maintenance', hooks: [{ type: 'command', command: 'setup-maintenance' }] },
  ])
  const runs = []
  const h = await harness(async (request) => {
    runs.push(JSON.parse(request.stdin))
    return { exitCode: 0, stdout: { text: hookResult('Setup', 'Maintenance only.') }, stderr: { text: '' } }
  })
  const agent = makeAgent(project, 'maintenance-session')
  try {
    const result = await h.command.handler({ agent, rawInput: 'maintenance' })
    assert.equal(result.kind, 'success')
    assert.equal(runs.length, 1)
    assert.equal(runs[0].trigger, 'maintenance')
    assert.equal(agent._injected[0].role, 'user')
    assert.equal(agent._injected[0].source.kind, 'cc-hooks')
    assert.equal(
      agent._injected[0].content[0].text,
      '<system-reminder source="Claude Code Setup Hook">\nMaintenance only.\n</system-reminder>',
    )

    assert.deepEqual(await h.command.handler({ agent, rawInput: 'init extra' }), {
      kind: 'error', text: 'Usage: /cc-setup [maintenance]',
    })
    assert.deepEqual(await h.command.handler({ rawInput: '' }), {
      kind: 'error', text: '/cc-setup requires an active session with a workspace',
    })
    assert.equal(runs.length, 1, 'invalid input and missing workspace never execute a hook')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('Setup is isolated by session cwd and reports empty matches and non-blocking hook failures accurately', async () => {
  const projectA = makeProject([{ matcher: 'init', hooks: [{ type: 'command', command: 'setup-a' }] }])
  const projectB = makeProject([{ matcher: 'maintenance', hooks: [{ type: 'command', command: 'setup-b' }] }])
  const runs = []
  const h = await harness(async (request) => {
    const payload = JSON.parse(request.stdin)
    runs.push({ command: request.command, payload })
    return {
      exitCode: 2,
      stdout: { text: hookResult('Setup', undefined, { decision: 'block' }) },
      stderr: { text: 'setup failed' },
    }
  })
  const agentA = makeAgent(projectA, 'session-a')
  const agentB = makeAgent(projectB, 'session-b')
  try {
    const failed = await h.command.handler({ agent: agentA, rawInput: '' })
    assert.equal(failed.kind, 'success', 'Setup failures are non-blocking')
    assert.match(failed.text, /1 non-blocking error/)
    assert.equal(agentA._injected.length, 0, 'exit 2 decisions and context are discarded')

    const empty = await h.command.handler({ agent: agentB, rawInput: '' })
    assert.deepEqual(empty, { kind: 'success', text: 'No Setup hooks matched init in this session.' })
    assert.equal(runs.length, 1, 'the other session does not inherit project A hooks')
    assert.equal(runs[0].command, 'setup-a')
    assert.equal(runs[0].payload.cwd, projectA)
    assert.ok(h.warnings.some((message) => message.includes('non-blocking')))

    const maintenance = await h.command.handler({ agent: agentB, rawInput: 'maintenance' })
    assert.equal(maintenance.kind, 'success')
    assert.match(maintenance.text, /1 non-blocking error/)
    assert.equal(runs.length, 2)
    assert.equal(runs[1].command, 'setup-b')
    assert.equal(runs[1].payload.cwd, projectB)
  } finally {
    rmSync(projectA, { recursive: true, force: true })
    rmSync(projectB, { recursive: true, force: true })
  }
})

test('Setup reports shell launch failures as non-blocking errors instead of a clean run', async () => {
  const project = makeProject([{ hooks: [{ type: 'command', command: 'missing-hook-runtime' }] }])
  const h = await harness(async () => {
    throw new Error('spawn failed: ENOENT')
  })
  const agent = makeAgent(project, 'setup-launch-failure')
  try {
    const result = await h.command.handler({ agent, rawInput: '' })
    assert.deepEqual(result, {
      kind: 'success',
      text: 'Setup hooks ran for this session (init) with 1 non-blocking error(s): [1] spawn failed: ENOENT.',
    })
    assert.deepEqual(agent._injected, [], 'a hook that could not launch cannot inject context')
    assert.ok(h.warnings.some((message) => message.includes('1 Setup hook(s) failed')))
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('Setup stderr feedback is capped by stderrSummaryMaxChars', async () => {
  const project = makeProject([{ hooks: [{ type: 'command', command: 'bad-hook' }] }])
  const h = await harness(async () => {
    throw new Error('x'.repeat(600))
  }, { stderrSummaryMaxChars: 24 })
  const agent = makeAgent(project, 'setup-long-stderr')
  try {
    const result = await h.command.handler({ agent, rawInput: '' })
    assert.match(result.text, /1 non-blocking error\(s\): \[1\] x{20}…\./)
    assert.ok(result.text.length < 120, 'the displayed error summary remains bounded')
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})

test('an already-cancelled Setup command does not launch hooks or inject context', async () => {
  const project = makeProject([{ hooks: [{ type: 'command', command: 'setup' }] }])
  let calls = 0
  const h = await harness(async () => {
    calls += 1
    return { exitCode: 0, stdout: { text: hookResult('Setup', 'late context') }, stderr: { text: '' } }
  })
  const agent = makeAgent(project, 'cancelled-session')
  const abort = new AbortController()
  abort.abort()
  try {
    const result = await h.command.handler({ agent, rawInput: '', signal: abort.signal })
    assert.deepEqual(result, { kind: 'error', text: 'Setup command was cancelled.' })
    assert.equal(calls, 0)
    assert.deepEqual(agent._injected, [])
  } finally {
    rmSync(project, { recursive: true, force: true })
  }
})
