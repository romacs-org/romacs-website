import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {globSync, readFileSync} from 'node:fs'
import catalog from './public/extensions/catalog.json' with {type:'json'}

const read = path => readFileSync('public/' + path, 'utf8')
const guide = read('llms.txt')
const tag = 'v' + catalog.romacsVersion
const docs = [...guide.matchAll(/https:\/\/raw\.githubusercontent\.com\/romacs-org\/romacs\/(v[^/]+)\/([^)]+)/g)]

test('the sitemap and sharing links point to each canonical page', () => {
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/romacs\.org\/sitemap\.xml$/m)
  const urls = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1])
  const pages = globSync('**/index.html', {cwd:'public'})
  assert.equal(urls.length, pages.length)
  for (const page of pages) {
    const url = 'https://romacs.org/' + page.slice(0, -'index.html'.length)
    const html = read(page)
    assert.ok(urls.includes(url), url)
    assert.ok(html.includes(`rel="canonical" href="${url}"`), page)
    assert.ok(html.includes(`property="og:url" content="${url}"`), page)
    assert.ok(html.includes('href="/llms.txt"'), page)
    for (const field of ['title', 'description', 'image']) {
      assert.ok(html.includes(`property="og:${field}" content="`), page)
    }
  }
})

test('the application, catalog and guide describe one release', () => {
  const [, json] = read('index.html').match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  const graph = JSON.parse(json)['@graph']
  const app = graph.find(node => node['@type'] === 'SoftwareApplication')
  const source = graph.find(node => node['@type'] === 'SoftwareSourceCode')
  assert.equal(source.targetProduct['@id'], app['@id'])
  assert.equal(app.softwareVersion, catalog.romacsVersion)
  assert.ok(guide.includes(`[Romacs ${catalog.romacsVersion}](${source.codeRepository}/releases/tag/${tag})`))
  assert.ok(docs.length)
  for (const [, version, path] of docs) assert.equal(version, tag, path)
})

test('the static list describes every extension without scripting', () => {
  const html = read('extensions/index.html')
  for (const item of catalog.extensions) {
    assert.ok(html.includes(`href="${item.repository}">${item.name} ↗</a> ${item.description}`), item.id)
  }
})

if (process.env.CHECK_RELEASE) {
  test('the guide links to the latest stable release and existing documents', () => {
    const api = path => JSON.parse(execFileSync('gh', ['api', 'repos/romacs-org/romacs/' + path], {maxBuffer: 16 * 1024 * 1024}))
    assert.equal(api('releases/latest').tag_name, tag)
    const files = api('git/trees/' + tag + '?recursive=1').tree
    for (const [, , path] of docs) assert.ok(files.some(file => file.path === path), path)
  })
}
