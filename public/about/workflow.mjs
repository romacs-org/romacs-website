import {logoReady} from '../landing.mjs'

const diagram = document.querySelector('.diagram')
const replay = document.querySelector('.workflow button')
const runtime = diagram.querySelector('.runtime span')
const codex = diagram.querySelector('.role')
const workers = diagram.querySelectorAll('.worker small')

const steps = [
  ['out', 'Starting 3 tasks', 'Wake me when all three finish', ['Trace folds', 'Check tests', 'Time scans']],
  ['in', '3 reports · 1 wake-up', 'Comparing findings', ['Full scan', 'No EOF test', '1K lines']],
  ['out', 'Routing feedback to each agent', 'Waiting for results', ['Skip folds', 'Test EOF', 'Try 1M lines']],
  ['results', '3 results · 1 wake-up', 'Checking the patch', ['Patch ready', 'Test passed', 'Report ready']],
  ['review', 'Opening a review', 'Requesting review'],
  ['feedback', 'Delivering reviewer feedback', 'Fixing the empty buffer case'],
  ['review', 'Resuming the same reviewer', 'Sending the revision'],
  [null, 'Review complete', 'Patch ready']
]

let timer
function play(index = 0) {
  clearTimeout(timer)
  const [flow, event, action, tasks] = steps[index]
  diagram.classList.add('playing')
  runtime.textContent = event
  codex.textContent = action
  tasks?.forEach((task, i) => { workers[i].textContent = task })
  if (!flow) {
    delete diagram.dataset.flow
    return
  }
  diagram.dataset.flow = flow
  for (const animation of diagram.getAnimations({subtree: true})) {
    if (animation instanceof CSSAnimation) animation.currentTime = 0
  }
  timer = setTimeout(() => play(index + 1), 2500)
}

logoReady.then(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < 0.6) return
    observer.disconnect()
    replay.hidden = false
    replay.addEventListener('click', () => play())
    play()
  }, {threshold: 0.6})
  observer.observe(diagram)
})
