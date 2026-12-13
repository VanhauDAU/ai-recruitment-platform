import { expect, test } from '@playwright/test'

const API_PATTERN = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/api\//
const ACCOUNT = { public_id: 'candidate_sound', role: 'candidate', email_verified: true, job_preferences_configured: true }
const DEFAULTS = { message_sound_enabled: true, message_sound_volume: 50, message_sound_do_not_disturb: false }

async function mockConnect(context) {
  const state = { ...DEFAULTS }
  await context.route(API_PATTERN, (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const json = (body) => route.fulfill({ json: body })
    if (path === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (path === '/api/auth/me/') {
      if (request.method() === 'PATCH') Object.assign(state, request.postDataJSON())
      return json({ ...ACCOUNT, ...state })
    }
    if (path === '/api/public/site/settings/') return json({ connect_enabled: true })
    if (path === '/api/shared/realtime/ticket/') return json({ ticket: 'sound-ticket' })
    if (path.endsWith('/unread-count/')) return json({ count: 0 })
    if (path.endsWith('/labels/')) return json([])
    return json({ results: [], count: 0 })
  })
  return state
}

async function observeSound(page) {
  await page.addInitScript(() => {
    window.connectChimes = 0
    const messageBuffers = new WeakSet()
    const originalFetch = window.fetch
    window.fetch = async (...args) => {
      const response = await originalFetch(...args)
      if (!String(args[0]).includes('procv-new-message')) return response
      const arrayBuffer = response.arrayBuffer.bind(response)
      response.arrayBuffer = async () => {
        const data = await arrayBuffer()
        messageBuffers.add(data)
        return data
      }
      return response
    }
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function (data) {
      const isMessage = messageBuffers.has(data)
      const buffer = await decode.call(this, data)
      if (isMessage) messageBuffers.add(buffer)
      return buffer
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.call(this, ...args)
      if (messageBuffers.has(this.buffer)) window.connectChimes += 1
    }
  })
}

async function connectSocket(page) {
  let socket
  let subscribedAt
  await page.routeWebSocket('**/ws/notifications/?ticket=*', (route) => {
    socket = route
    subscribedAt = Date.now()
    route.send(JSON.stringify({ type: 'ready', subscribed_at: subscribedAt }))
  })
  return {
    clear() { socket = undefined },
    ready: () => Boolean(socket),
    send(id, { mine = false, historical = false } = {}) {
      socket.send(JSON.stringify({
        type: 'chat.message.created',
        conversation: 'cnv_test',
        message: {
          public_id: id,
          body: id,
          kind: 'text',
          mine,
          created_at: new Date(historical ? subscribedAt - 1000 : Date.now()).toISOString(),
        },
      }))
    },
  }
}

const settingsButton = (page) => page.getByRole('button', { name: 'Cài đặt âm báo tin nhắn' })
const settingsDialog = (page) => page.getByRole('dialog', { name: 'Cài đặt âm báo tin nhắn' })
const chimes = (page) => page.evaluate(() => window.connectChimes)
const visualNotice = (page, id) => page.locator('[data-sonner-toast]').filter({ hasText: id })

async function openConnect(page) {
  await page.goto('/procv-connect')
  await expect(settingsButton(page)).toBeVisible()
}

test('only an unlocked recipient hears one chime across tabs and a burst', async ({ context, page }) => {
  await mockConnect(context)
  const other = await context.newPage()
  const [firstSocket, secondSocket] = await Promise.all([connectSocket(page), connectSocket(other)])
  await Promise.all([observeSound(page), observeSound(other)])
  const mediaRequests = []
  context.on('request', (request) => {
    if (request.resourceType() === 'fetch' && request.url().includes('procv-new-message')) {
      mediaRequests.push(request.url())
    }
  })
  await Promise.all([openConnect(page), openConnect(other)])
  await expect.poll(() => firstSocket.ready() && secondSocket.ready()).toBe(true)
  firstSocket.send('Tin trước tương tác')
  await expect(visualNotice(page, 'Tin trước tương tác')).toBeVisible()
  expect(mediaRequests).toHaveLength(0)

  for (const tab of [page, other]) {
    await settingsButton(tab).click()
    await settingsDialog(tab).getByRole('button', { name: 'Hủy' }).click()
  }
  firstSocket.send('Tin tự gửi', { mine: true })
  firstSocket.send('Tin lịch sử', { historical: true })
  await expect(visualNotice(page, 'Tin lịch sử')).toBeVisible()
  expect(mediaRequests).toHaveLength(0)

  firstSocket.send('Tin mới A')
  secondSocket.send('Tin mới A')
  firstSocket.send('Tin mới B')
  secondSocket.send('Tin mới B')
  const totalChimes = async () => (await chimes(page)) + (await chimes(other))
  await expect.poll(totalChimes).toBe(1)
  await expect.poll(async () => (await visualNotice(page, 'Tin mới B').count()) + (await visualNotice(other, 'Tin mới B').count())).toBe(1)
  expect(await totalChimes()).toBe(1)

  firstSocket.clear()
  await openConnect(page)
  await expect.poll(firstSocket.ready).toBe(true)
  await settingsButton(page).click()
  await settingsDialog(page).getByRole('button', { name: 'Hủy' }).click()
  firstSocket.send('Tin từ phiên cũ', { historical: true })
  await expect(visualNotice(page, 'Tin từ phiên cũ')).toBeVisible()
  expect(await chimes(page)).toBe(0)
  expect(mediaRequests).toHaveLength(1)
})

test('saves volume and do not disturb and applies them in another tab', { tag: '@responsive' }, async ({ context, page }) => {
  const saved = await mockConnect(context)
  const socket = await connectSocket(page)
  await observeSound(page)
  const other = await context.newPage()
  await connectSocket(other)
  await Promise.all([openConnect(page), openConnect(other)])
  await settingsButton(page).click()
  const dialog = settingsDialog(page)
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await dialog.getByRole('slider', { name: 'Âm lượng' }).press('ArrowLeft')
  await dialog.getByRole('checkbox', { name: /Không làm phiền/ }).check()
  await dialog.getByRole('button', { name: 'Lưu cài đặt' }).click()
  await expect(dialog).toBeHidden()
  expect(saved).toMatchObject({ message_sound_volume: 49, message_sound_do_not_disturb: true })

  await settingsButton(other).click()
  await expect(settingsDialog(other).getByRole('checkbox', { name: /Không làm phiền/ })).toBeChecked()
  await expect(settingsDialog(other).getByRole('slider', { name: 'Âm lượng' })).toHaveValue('49')

  await expect.poll(socket.ready).toBe(true)
  socket.send('Tin đến khi không làm phiền')
  await expect(visualNotice(page, 'Tin đến khi không làm phiền')).toBeVisible()
  expect(await chimes(page)).toBe(0)

  await openConnect(page)
  await settingsButton(page).click()
  await expect(dialog.getByRole('checkbox', { name: /Không làm phiền/ })).toBeChecked()
  await expect(dialog.getByRole('slider', { name: 'Âm lượng' })).toHaveValue('49')
})
