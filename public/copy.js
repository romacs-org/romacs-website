document.addEventListener("click", async event => {
  const copy = event.target.closest(".shell button")
  if (!copy) return
  const code = copy.closest(".shell").querySelector("code")
  try {
    await navigator.clipboard.writeText(code.textContent)
    copy.textContent = 'Copied'
  } catch {
    window.getSelection().selectAllChildren(code)
    copy.textContent = 'Selected'
  }
  setTimeout(() => { copy.textContent = 'Copy' }, 2000)
})

for (const link of document.querySelectorAll('[aria-haspopup="dialog"]')) {
  const dialog = document.getElementById(link.getAttribute('aria-controls'))
  link.onclick = event => {
    event.preventDefault()
    dialog.showModal()
  }
  if (location.hash === '#' + dialog.id) dialog.showModal()
}
