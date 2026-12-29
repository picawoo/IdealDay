// Chrome DevTools snippet. Use a test workspace with a scheduled task named
// 'А'.repeat(145). Open the day planner, run here and again after preview/edit.
(() => {
  const panel = document.querySelector('dialog[open] [aria-label="Содержимое плана"]')
  if (!panel) throw new Error('Откройте планировщик')
  const title = 'А'.repeat(145)
  const item = [...panel.querySelectorAll('li, label, strong')].find(node => node.textContent.includes(title))
  if (!item) throw new Error('В текущем плане нет контрольного названия')
  const dialog = panel.closest('dialog')
  const overflow = [dialog, panel, ...panel.querySelectorAll('section, ul, li, label, strong, button')]
    .filter(node => node.clientWidth && node.scrollWidth > node.clientWidth + 1)
  if (overflow.length) throw new Error('Горизонтальное переполнение: ' + overflow[0].className)
  const range = document.createRange()
  range.selectNodeContents(item)
  const bounds = panel.getBoundingClientRect()
  for (const rect of range.getClientRects()) {
    if (rect.left < bounds.left - 1 || rect.right > bounds.left + panel.clientWidth + 1) {
      throw new Error('Часть названия выходит за видимую область')
    }
  }
  if (panel.scrollHeight > panel.clientHeight) {
    const top = panel.scrollTop
    panel.scrollTop = top ? 0 : panel.scrollHeight
    const moved = panel.scrollTop !== top
    panel.scrollTop = top
    if (!moved) throw new Error('Вертикальная прокрутка недоступна')
  }
  return { width: panel.clientWidth, content: panel.scrollWidth }
})()
