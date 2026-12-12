function search(extensions, query = '') {
  const terms = query.toLowerCase().split(/[\s-]+/).filter(Boolean)
  return extensions.filter(item => {
    const fields = [
      item.id, item.name, item.description, ...(item.keywords ?? []),
      ...item.capabilities, ...item.commands, ...item.mcpTools, ...item.requires
    ]
    const text = fields.join(' ').toLowerCase()
    return terms.every(term => text.includes(term))
  }).map(({id, name, description}) => ({id, name, description}))
}

export function catalogTools(extensions) {
  function tool(name, description, schema, run) {
    return {
      name, description,
      inputSchema: {type: 'object', additionalProperties: false, ...schema},
      annotations: {readOnlyHint: true},
      async execute(input = {}) {
        const value = run(input)
        return {
          content: [{type: 'text', text: JSON.stringify(value ?? {error: 'Unknown extension'})}],
          isError: value === undefined
        }
      }
    }
  }

  return [
    tool('list_romacs_extensions', 'Find extensions by capability, command or requirement. Use short keywords. All terms must match. Omit query for all.',
      {properties: {query: {type: 'string'}}},
      ({query}) => search(extensions, query)),
    tool('get_romacs_extension', 'Get pinned source, requirements, commands, setup and verification steps. Runs no commands.',
      {properties: {id: {type: 'string', enum: extensions.map(item => item.id)}}, required: ['id']},
      ({id}) => extensions.find(item => item.id === id))
  ]
}
