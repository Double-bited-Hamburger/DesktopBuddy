// The fishing button over the duck (see src/main/reel-window.ts). The label comes in the URL hash
// (plain text, never parsed as HTML). It lights up and wiggles while a fish bites; a click only
// asks main, which judges the bite window. No timers: the wiggle is a CSS animation that runs
// only during a bite.
const button = document.getElementById('reel')
if (button) {
  let label = ''
  try {
    label = decodeURIComponent(location.hash.slice(1)).slice(0, 32)
  } catch {
    label = ''
  }
  button.textContent = label || 'Catch!'
  button.addEventListener('click', () => window.buddy.reel.catch())
  window.buddy.reel.onBite((biting) => button.classList.toggle('bite', biting))
  button.hidden = false
}
