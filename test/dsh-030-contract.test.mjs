import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const manifest = (name) => JSON.parse(readFileSync(new URL(`../packages/${name}/package.json`, import.meta.url)))

const DSH_RANGE = '>=0.3.0-rc.2 <0.4.0-0'

test('plugin bundles accept every DSH 0.3 release instead of pinning one RC', () => {
  for (const name of ['cc-ecosystem', 'cc-hooks', 'cc-skills', 'cc-agents', 'cc-mcp', 'cc-permissions', 'cc-memory']) {
    assert.equal(manifest(name).engines.dsh, DSH_RANGE, name)
  }
})

test('the adapters and protocol accept the DSH 0.3 host contract range', () => {
  const hooks = manifest('cc-hooks')
  assert.equal(hooks.dependencies['@deepseek-ai/dsh-hook-protocol'], '^0.3.0-rc.2')
  for (const name of ['cc-hooks', 'cc-skills', 'cc-agents']) {
    assert.equal(manifest(name).peerDependencies['@deepseek-ai/dsh-llm'], DSH_RANGE, name)
  }
  assert.equal(manifest('cc-mcp').peerDependencies['@deepseek-ai/dsh-subprocess'], DSH_RANGE)
})

test('umbrella requires matching adapter versions', () => {
  const umbrella = manifest('cc-ecosystem')
  for (const name of ['cc-hooks', 'cc-skills', 'cc-agents', 'cc-mcp', 'cc-permissions', 'cc-memory']) {
    const adapter = manifest(name)
    assert.equal(umbrella.dependencies[adapter.name], `^${adapter.version}`, adapter.name)
  }
})
