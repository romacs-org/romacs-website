import {loadCatalog} from './catalog.mjs'

const section = document.querySelector('section')

function render(item) {
  const row = document.querySelector('template').content.firstElementChild.cloneNode(true)
  row.id = item.id
  row.querySelector('strong').textContent = item.name
  row.querySelector('.description').textContent = item.description
  row.querySelector('.requires').textContent = ['Romacs ' + item.minimumRomacsVersion + '+', ...item.requires].join(' · ')
  row.querySelector('.source').href = item.readme
  row.querySelector('.archive').href = item.archive
  row.querySelector('.setup').textContent = item.setup
  row.querySelector('.launch').textContent = item.launch
  const [clone, install] = row.querySelectorAll('code')
  clone.textContent = item.clone
  install.textContent = ['cd ' + item.directory, ...item.install].join(' &&\n')
  section.append(row)
}

function openLinkedRow() {
  const row = document.getElementById(location.hash.slice(1))
  if (row instanceof HTMLDetailsElement) {
    row.open = true
    row.scrollIntoView()
  }
}

loadCatalog().then(extensions => {
  extensions.forEach(render)
  openLinkedRow()
  window.addEventListener('hashchange', openLinkedRow)
}).catch(() => { section.textContent = 'Unable to load the catalog. Reload to try again.' })
