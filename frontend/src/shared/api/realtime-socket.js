import client from './client'

const TICKET_PATH = '/shared/realtime/ticket/'
const SOCKET_PATH = '/ws/notifications/'
const HEARTBEAT_MS = 25_000
const STALE_MS = 60_000
const RETRY_BASE_MS = 1_000
const RETRY_MAX_MS = 30_000
const CLOSE_UNAUTHORIZED = 4401

const listeners = new Set()
const statusListeners = new Set()
let status = 'idle'
let socket = null
let attempt = 0
let retryTimer = 0
let heartbeatTimer = 0
let lastMessageAt = 0
let connecting = false
let liveClock = null

export function socketUrl(baseURL = client.defaults.baseURL, location = window.location) {
  const api = new URL(baseURL, location.href)
  const protocol = api.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${api.host}${SOCKET_PATH}`
}

export function retryDelay(failures, random = Math.random) {
  const ceiling = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.max(0, failures - 1))
  return Math.round(ceiling / 2 + random() * (ceiling / 2))
}

function setStatus(next) {
  if (status === next) return
  status = next
  if (next !== 'open') liveClock = null
  statusListeners.forEach((listener) => listener(next))
}

function emit(event) {
  listeners.forEach((listener) => {
    try {
      listener(event)
    } catch {
    }
  })
}

function clearTimers() {
  window.clearTimeout(retryTimer)
  window.clearInterval(heartbeatTimer)
  retryTimer = 0
  heartbeatTimer = 0
}

function closeSocket() {
  const current = socket
  socket = null
  if (current) {
    current.onopen = null
    current.onmessage = null
    current.onclose = null
    current.onerror = null
    if (current.readyState <= 1) current.close(1000)
  }
}

function scheduleReconnect() {
  window.clearTimeout(retryTimer)
  if (!listeners.size) {
    setStatus('idle')
    return
  }
  setStatus('reconnecting')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  attempt += 1
  retryTimer = window.setTimeout(connect, retryDelay(attempt))
}

function startHeartbeat() {
  window.clearInterval(heartbeatTimer)
  heartbeatTimer = window.setInterval(() => {
    if (!socket || socket.readyState !== 1) return
    if (Date.now() - lastMessageAt > STALE_MS) {
      closeSocket()
      scheduleReconnect()
      return
    }
    socket.send('{"type":"ping"}')
  }, HEARTBEAT_MS)
}

function handleMessage({ data }) {
  lastMessageAt = Date.now()
  let event
  try {
    event = JSON.parse(data)
  } catch {
    return
  }
  if (!event || typeof event.type !== 'string' || event.type === 'pong') return
  if (event.type === 'ready') {
    liveClock = {
      subscribedAt: Number.isFinite(event.subscribed_at) ? event.subscribed_at : Date.now(),
      receivedAt: performance.now(),
    }
    attempt = 0
    setStatus('open')
    emit({ type: 'connected' })
    return
  }
  emit(event)
}

async function connect() {
  if (connecting || socket || !listeners.size) return
  connecting = true
  setStatus('connecting')
  let ticket
  try {
    ;({ data: { ticket } } = await client.post(TICKET_PATH))
  } catch (error) {
    connecting = false
    if (error?.response?.status === 401 || error?.response?.status === 403) {
      setStatus('idle')
      return
    }
    scheduleReconnect()
    return
  }
  connecting = false
  if (!listeners.size) {
    setStatus('idle')
    return
  }
  const next = new WebSocket(`${socketUrl()}?ticket=${encodeURIComponent(ticket)}`)
  socket = next
  lastMessageAt = Date.now()
  next.onmessage = handleMessage
  next.onopen = startHeartbeat
  next.onclose = (event) => {
    if (socket !== next) return
    socket = null
    clearTimers()
    if (event.code === CLOSE_UNAUTHORIZED && attempt === 0) {
      attempt = 1
      connect()
      return
    }
    scheduleReconnect()
  }
}

function reconnectNow() {
  if (!listeners.size || socket || connecting) return
  window.clearTimeout(retryTimer)
  connect()
}

function handleVisibility() {
  if (document.visibilityState === 'visible') reconnectNow()
}

function start() {
  window.addEventListener('online', reconnectNow)
  document.addEventListener('visibilitychange', handleVisibility)
  attempt = 0
  connect()
}

function stop() {
  window.removeEventListener('online', reconnectNow)
  document.removeEventListener('visibilitychange', handleVisibility)
  clearTimers()
  closeSocket()
  setStatus('idle')
}

export function subscribeRealtime(listener) {
  listeners.add(listener)
  if (listeners.size === 1) start()
  return () => {
    listeners.delete(listener)
    if (!listeners.size) stop()
  }
}

export function sendRealtime(message) {
  if (!socket || socket.readyState !== 1) return false
  try {
    socket.send(JSON.stringify(message))
    return true
  } catch {
    return false
  }
}

export function getRealtimeStatus() {
  return status
}

export function getRealtimeClock() {
  return liveClock && {
    subscribedAt: liveClock.subscribedAt,
    now: liveClock.subscribedAt + (performance.now() - liveClock.receivedAt),
  }
}

export function subscribeRealtimeStatus(listener) {
  statusListeners.add(listener)
  return () => statusListeners.delete(listener)
}
