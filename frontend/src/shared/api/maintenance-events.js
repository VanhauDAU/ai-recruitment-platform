const subscribers = new Set()

export function notifyMaintenance(message) {
  subscribers.forEach((subscriber) => subscriber(message))
}

export function subscribeToMaintenance(subscriber) {
  subscribers.add(subscriber)
  return () => subscribers.delete(subscriber)
}
