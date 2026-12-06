(() => {
  const panel = document.querySelector('#gruppenbildung')
  if (!panel) return

  const grid = panel.querySelector('[data-groups]')
  const status = panel.querySelector('[data-groups-status]')
  const fileInput = panel.querySelector('input')
  let selectionVersion = 0

  function showGroups(text) {
    const groups = text.split(/\r\n?|\n/).map(line => line.trim()).join('\n')
      .split(/\n{2,}/)
      .map(block => block.split('\n').filter(Boolean))
      .filter(group => group.length)

    grid.replaceChildren(...groups.map((names, index) => {
      const card = document.createElement('div')
      card.className = 'gruppenkarte'
      const title = document.createElement('strong')
      title.textContent = `Gruppe ${index + 1}`
      const list = document.createElement('ul')
      for (const name of names) {
        const item = document.createElement('li')
        item.textContent = name
        list.append(item)
      }
      card.append(title, list)
      return card
    }))
    status.hidden = groups.length > 0
    if (!groups.length) status.textContent = 'Die Gruppeneinteilung ist leer.'
    window.PresentationFit?.run()
  }

  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files
    if (!file) return
    const version = ++selectionVersion
    try {
      if (file.size > 256 * 1024) throw new Error('Datei zu gross')
      const text = await file.text()
      if (version === selectionVersion) showGroups(text)
    } catch {
      if (version === selectionVersion) {
        status.hidden = false
        status.textContent = 'Die Gruppeneinteilung konnte nicht gelesen werden.'
      }
    } finally {
      if (version === selectionVersion) fileInput.value = ''
    }
  })

  if (document.documentElement.hasAttribute('data-lokale-listen')
      && location.protocol === 'http:' && location.hostname === '127.0.0.1') {
    fetch('./_gruppen', { cache: 'no-store' }).then(async response => {
      if (!response.ok || !response.headers.get('Content-Type')?.startsWith('text/plain')) return
      const text = await response.text()
      if (selectionVersion === 0) showGroups(text)
    }).catch(() => {})
  }
})()
