(() => {
  const panel = document.querySelector('#namensraeder')
  if (!panel) return

  const grid = panel.querySelector('[data-wheels]')
  const all = panel.querySelector('[data-spin-all]')
  const status = panel.querySelector('[data-list-status]')
  const fileInput = panel.querySelector('input[type="file"]')
  const template = panel.querySelector('template')
  const colors = ['#244c6b', '#24665d', '#703c54', '#75501e', '#444d79']
  const turn = 360
  const tau = 2 * Math.PI
  const rosterLimit = 1000
  let wheels = []
  let names = []
  let loadVersion = 0

  function paint(canvas) {
    const ctx = canvas.getContext('2d')
    const radius = canvas.width / 2
    const sector = tau / names.length
    ctx.translate(radius, radius)
    ctx.font = '600 27px system-ui'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'

    names.forEach((name, index) => {
      const start = index * sector - Math.PI / 2
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, radius - 3, start, start + sector)
      ctx.closePath()
      ctx.fillStyle = colors[index % colors.length]
      ctx.fill()
      ctx.strokeStyle = '#f4f8fa'
      ctx.lineWidth = 2
      ctx.stroke()

      if (names.length > 40) return
      ctx.save()
      ctx.rotate(start + sector / 2)
      ctx.fillStyle = '#fff'
      ctx.fillText(name, radius - 20, 0, radius - 80)
      ctx.restore()
    })

    ctx.beginPath()
    ctx.arc(0, 0, 26, 0, tau)
    ctx.fillStyle = '#e8eff5'
    ctx.fill()
  }

  function install(text) {
    names = text.split(/\r\n?|\n/).map(name => name.trim()).filter(Boolean).slice(0, rosterLimit)
    grid.replaceChildren()
    wheels = []
    grid.hidden = all.hidden = !names.length
    all.disabled = false
    if (!names.length) {
      status.textContent = 'Die Klassenliste ist leer. Gib einen Namen pro Zeile ein.'
      return
    }

    status.textContent = `${names.length} ${names.length === 1 ? 'Name' : 'Namen'} geladen`
    wheels = Array.from({ length: 4 }, (_, index) => {
      const card = template.content.firstElementChild.cloneNode(true)
      const button = card.querySelector('button')
      const canvas = card.querySelector('canvas')
      const output = card.querySelector('output')
      button.setAttribute('aria-label', `Rad ${index + 1} drehen`)
      output.setAttribute('aria-label', `Ergebnis Rad ${index + 1}`)
      paint(canvas)
      const wheel = { button, canvas, output, angle: 0 }
      button.addEventListener('click', event => {
        if (event.detail > 0) void spin(wheel)
      })
      grid.append(card)
      return wheel
    })
    window.PresentationFit?.run()
  }

  async function spin(wheel) {
    if (wheel.button.disabled || !names.length) return
    const drawNames = names
    const index = Math.floor(Math.random() * drawNames.length)
    const target = (turn - (index + 0.5) * turn / drawNames.length) % turn
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const distanceToTarget = (target - wheel.angle + turn) % turn
    const next = wheel.angle + distanceToTarget + (reducedMotion ? 1 : 4) * turn
    const rotate = angle => `rotate(${angle}deg)`
    wheel.button.disabled = true
    all.disabled = true
    wheel.output.textContent = '…'
    const animation = wheel.canvas.animate(
      [{ transform: rotate(wheel.angle) }, { transform: rotate(next) }],
      {
        duration: reducedMotion ? 500 : 2400,
        easing: 'cubic-bezier(.18,.65,.22,1)',
        fill: 'forwards'
      }
    )
    await animation.finished
    wheel.angle = target
    wheel.canvas.style.transform = rotate(target)
    animation.cancel()
    if (!wheel.button.isConnected) return
    wheel.output.textContent = drawNames[index]
    wheel.button.disabled = false
    all.disabled = wheels.some(item => item.button.disabled)
    window.PresentationFit?.run()
  }

  all.addEventListener('click', event => {
    if (event.detail > 0) wheels.forEach(wheel => { void spin(wheel) })
  })

  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files
    if (!file) return
    const version = ++loadVersion
    try {
      if (file.size > 256 * 1024) throw new Error('Klassenliste zu gross')
      const text = await file.text()
      if (version === loadVersion) install(text)
    } catch {
      if (version === loadVersion) {
        install('')
        status.textContent = 'Die Klassenliste konnte nicht gelesen werden. Wähle eine UTF-8-Textdatei.'
      }
    } finally {
      if (version === loadVersion) fileInput.value = ''
    }
  })

  if (document.documentElement.hasAttribute('data-lokale-listen')
      && location.protocol === 'http:' && location.hostname === '127.0.0.1') {
    const version = loadVersion
    fetch('./_klassenliste', { cache: 'no-store' }).then(async response => {
      if (!response.ok || !response.headers.get('Content-Type')?.startsWith('text/plain')) return
      const text = await response.text()
      if (version === loadVersion) install(text)
    }).catch(() => {})
  }
})()
