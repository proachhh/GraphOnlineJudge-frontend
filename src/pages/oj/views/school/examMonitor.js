// One persisted key per event. Acknowledging an event in one tab must never
// overwrite the entire queue of another tab. No answers or code are stored.
function eventId () {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
}

export function retryDelay (failures) {
  return Math.min(30000, 3000 * 2 ** Math.min(4, failures - 1))
}

export function transient (err) {
  const status = err?.response?.status || err?.status
  return !status || status === 408 || status === 429 || status >= 500
}

export class MonitorQueue {
  constructor (exam, send, notify) {
    this.exam = exam.id
    this.session = exam.participation_id
    this.prefix = 'oj:monitor:1:' + this.exam + ':' + this.session + ':'
    this.offset = (exam.server_time_ms || Date.now()) - Date.now()
    this.send = send
    this.notify = notify
    this.queue = []
    this.open = {}
    this.failures = 0
    this.online = true
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(this.prefix)) continue
        try {
          const record = JSON.parse(localStorage.getItem(key))
          if (record && record.exam_id === this.exam && record.participation_id === this.session &&
              typeof record.occurred_at === 'string' && key === this.prefix + record.event_id) this.queue.push(record)
        } catch { this.storageError = true }
      }
      this.queue.sort((a,b) => a.occurred_at.localeCompare(b.occurred_at))
      const saved = JSON.parse(sessionStorage.getItem(this.prefix))
      for (const kind of ['connection_lost', 'switch_screen', 'fullscreen_exit']) {
        if (Number.isFinite(saved?.[kind])) this.open[kind] = saved[kind]
      }
    } catch { this.storageError = true }
    this.update()
  }

  update () {
    this.notify({ pending: this.queue.length, storageError: !!this.storageError, rejected: !!this.rejected })
  }

  // Keep interval starts in this tab, even after their POST succeeds.
  interval (kind, away, returned) {
    if (this.stopped || !!this.open[kind] === away) return false
    const time = Date.now() + this.offset
    const record = { exam_id: this.exam, participation_id: this.session, event_id: eventId(),
      event_type: away ? kind : returned, occurred_at: new Date(time).toISOString() }
    if (away) this.open[kind] = time
    else {
      record.duration = Math.min(31536000, Math.max(0, Math.round((time - this.open[kind]) / 1000)))
      delete this.open[kind]
    }
    this.queue.push(record)
    try {
      localStorage.setItem(this.prefix + record.event_id, JSON.stringify(record))
      sessionStorage.setItem(this.prefix, JSON.stringify(this.open))
    } catch { this.storageError = true }
    this.update()
    this.flush()
    return true
  }

  flush () {
    if (this.inFlight) return this.inFlight
    if (this.stopped || !this.online || !this.queue.length || this.retry) return
    this.inFlight = this.drain().finally(() => { this.inFlight = null })
    return this.inFlight
  }

  async drain () {
    while (this.online && this.queue.length && !this.stopped) {
      const record = this.queue[0]
      try {
        await this.send(record)
      } catch (err) {
        if (this.stopped) return
        if (transient(err)) {
          this.retry = setTimeout(() => this.resume(), retryDelay(++this.failures))
          return
        }
        // A rejected record must not block subsequent valid events.
        this.rejected = true
      }
      this.failures = 0
      try { localStorage.removeItem(this.prefix + record.event_id) } catch { this.storageError = true }
      this.queue.shift()
      if (!this.stopped) this.update()
    }
  }

  resume () {
    clearTimeout(this.retry)
    this.retry = null
    this.online = true
    return this.flush()
  }

  stop (sealed = false) {
    this.stopped = true
    clearTimeout(this.retry)
    if (!sealed) return
    // Closed exams no longer accept writes. Normal navigation preserves pending events.
    try {
      for (const item of this.queue) localStorage.removeItem(this.prefix + item.event_id)
      sessionStorage.removeItem(this.prefix)
    } catch { /* storage unavailable */ }
  }
}
