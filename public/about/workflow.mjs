import {logoReady} from '../landing.mjs'

const diagram = document.querySelector('.diagram')
const replay = document.querySelector('.workflow button')

function play() {
  diagram.classList.add('playing')
  for (const animation of diagram.getAnimations({subtree: true})) {
    animation.currentTime = 0
    animation.play()
  }
}

logoReady.then(() => {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < 0.6) return
    observer.disconnect()
    replay.hidden = false
    replay.addEventListener('click', play)
    play()
  }, {threshold: 0.6})
  observer.observe(diagram)
})
