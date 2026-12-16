import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const manifest = (name) => JSON.parse(readFileSync(new URL(`../packages/${name}/package.json`, import.meta.url)))

test('plugin bundles target only the tested DSH release', () => {
  for (const name of ['cc-ecosystem', 'cc-hooks', 'cc-skills', 'cc-agents', 'cc-mcp', 'cc-permissions', 'cc-memory']) {
    assert.equal(manifest(name).engines.dsh, '0.3.0-rc.2', name)
  }
})

test('the adapters and protocol use the exact 0.3.0-rc.2 host contracts', () => {
  const hooks = manifest('cc-hooks')
  assert.equal(hooks.dependencies['@deepseek-ai/dsh-hook-protocol'], '0.3.0-rc.2')
  for (const name of ['cc-hooks', 'cc-skills', 'cc-agents']) {
    assert.equal(manifest(name).peerDependencies['@deepseek-ai/dsh-llm'], '0.3.0-rc.2', name)
  }
  assert.equal(manifest('cc-mcp').peerDependencies['@deepseek-ai/dsh-subprocess'], '0.3.0-rc.2')
})

test('umbrella requires matching adapter versions', () => {
  const umbrella = manifest('cc-ecosystem')
  for (const name of ['cc-hooks', 'cc-skills', 'cc-agents', 'cc-mcp', 'cc-permissions', 'cc-memory']) {
    const adapter = manifest(name)
    assert.equal(umbrella.dependencies[adapter.name], `^${adapter.version}`, adapter.name)
  }
})
