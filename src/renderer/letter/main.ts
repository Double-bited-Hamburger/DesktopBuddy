// A friend's message (src/main/letter-window.ts): drawn from the URL hash, no timers. It stays
// until a button is pressed; main is told which one and how tall the card is. Text only.

export {} // its own scope (the bubble page has functions of the same names)

const CHOICES = ['wave', 'reply', 'ok'] as const

function readHash(): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(decodeURIComponent(location.hash.slice(1)))
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

const set = (id: string, value: unknown) => {
  const element = document.getElementById(id)
  if (element) element.textContent = typeof value === 'string' ? value.slice(0, 200) : ''
}

function show(): void {
  const card = readHash()
  if (!card) return
  set('name', card.name)
  set('more', card.more)
  set('text', card.text)
  for (const choice of CHOICES) {
    const button = document.querySelector(`[data-choice="${choice}"]`)
    const label = card[choice]
    if (button && typeof label === 'string') button.textContent = label.slice(0, 24)
  }
  const tail = document.getElementById('tail')
  const at = typeof card.tail === 'number' ? card.tail : window.innerWidth / 2
  if (tail) tail.style.left = `${Math.max(4, Math.min(window.innerWidth - 16, at - 6))}px`
  const main = document.querySelector('main')
  main?.removeAttribute('hidden')
  if (main) window.buddy.letter.size(main.offsetHeight)
}

for (const choice of CHOICES)
  document
    .querySelector(`[data-choice="${choice}"]`)
    ?.addEventListener('click', () => window.buddy.letter.pick(choice))
window.addEventListener('hashchange', show)
show()
