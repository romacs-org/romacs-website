import test from 'node:test'
import assert from 'node:assert/strict'
import catalog from './public/extensions/catalog.json' with {type:'json'}
import {catalogTools} from './public/extensions/tools.mjs'

const {extensions} = catalog
const [list, get] = catalogTools(extensions)
const read = async (tool, args) => JSON.parse((await tool.execute(args)).content[0].text)

test('each listed ID resolves to one complete installation record', async () => {
  const ids = (await read(list)).map(item => item.id)
  assert.equal(new Set(ids).size, extensions.length)
  for (const id of ids) {
    const item = await read(get, {id})
    assert.equal(item.id, id)
    for (const key of ['repository', 'archive']) assert.equal(new URL(item[key]).protocol, 'https:')
    for (const key of ['requires', 'clone', 'directory', 'setup', 'install', 'launch']) assert.ok(item[key].length)
  }
})

test('discover by purpose and distinguish a missing ID from no matches', async () => {
  assert.equal((await read(list, {query:'WEB server'}))[0].id, 'romacs-agent-web')
  assert.equal((await read(list, {query:'xmpp'}))[0].id, 'romacs-jabber')
  assert.deepEqual(await read(list, {query:'missing-extension'}), [])
  assert.equal((await get.execute({id:'missing-extension'})).isError, true)
})

test('search combines terms across fields without returning commands', async () => {
  const matches = await read(list, {query:'phone   WEB-server'})
  assert.deepEqual(matches.map(item => item.id), ['romacs-agent-web'])
  assert.equal('install' in matches[0], false)
  assert.deepEqual(await read(list, {query:'phone XMPP'}), [])
  assert.deepEqual(await read(list, {query:'   '}), await read(list))
})

test('WebMCP details and download instructions match the catalog revision', async () => {
  assert.equal(catalog.schemaVersion, 1)
  assert.match(catalog.romacsVersion, /^\d+\.\d+\.\d+$/)
  for (const item of extensions) {
    assert.deepEqual(await read(get, {id: item.id}), item)
    assert.match(item.revision, /^[0-9a-f]{40}$/)
    assert.equal(item.archive, item.repository + '/archive/' + item.revision + '.zip')
    assert.equal(item.readme, item.repository + '/blob/' + item.revision + '/README.md')
    assert.ok(item.clone.includes(item.repository) && item.clone.includes(item.revision))
    assert.match(item.minimumRomacsVersion, /^\d+\.\d+\.\d+$/)
    for (const key of ['owner', 'license', 'capabilities', 'verify']) assert.ok(item[key].length)
  }
})

test('discover by command or capability without knowing the project name', async () => {
  assert.equal((await read(list, {query:'join-muc'}))[0].id, 'romacs-jabber')
  assert.equal((await read(list, {query:'review approvals'}))[0].id, 'romacs-agent-web')
  assert.equal((await read(list, {query:'fullscreen'}))[0].id, 'romacs-doom')
})
