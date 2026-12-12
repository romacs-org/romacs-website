import {catalogTools} from './tools.mjs'

let request

export function loadCatalog() {
  request ??= fetch(new URL('catalog.json', import.meta.url)).then(async response => {
    if (!response.ok) throw Error(response.statusText)
    return (await response.json()).extensions
  })
  return request
}

async function register(context) {
  const tools = catalogTools(await loadCatalog())
  for (const tool of tools) await context.registerTool(tool)
  const status = document.querySelector('#access')
  if (status) status.textContent = 'Two read-only tools are available to browser agents.'
}

const context = document.modelContext ?? navigator.modelContext
if (context?.registerTool) {
  const ready = register(context).catch(error => console.warn('WebMCP unavailable', error))
  context.waitForToolsUntil?.(ready)
}
