"use client"
import { useEffect, useRef } from "react"

export default function ClientLogger() {
  const logQueue = useRef<{level: string, message: string}[]>([])

  useEffect(() => {
    const originalLog = console.log
    const originalWarn = console.warn
    const originalError = console.error

    const formatArgs = (args: any[]) => 
      args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')

    const flushLogs = () => {
      if (logQueue.current.length === 0) return
      const batch = [...logQueue.current]
      logQueue.current = [] // Clear immediately

      // Assuming your API is updated to handle an array of logs, 
      // or you loop them here. For your current API:
      batch.forEach(({level, message}) => {
        fetch('/api/logger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ level, message }),
        }).catch(() => {})
      })
    }

    const queueLog = (level: string, message: string) => {
      logQueue.current.push({ level, message })
      if (level === "fatal" || level === "error" || logQueue.current.length >= 20) {
        flushLogs()
      }
    }

    console.log = (...args) => {
      originalLog(...args)
      queueLog("info", formatArgs(args))
    }
    console.warn = (...args) => {
      originalWarn(...args)
      queueLog("warn", formatArgs(args))
    }
    console.error = (...args) => {
      originalError(...args)
      queueLog("error", formatArgs(args))
    }

    const handleUncaughtError = (event: ErrorEvent) => {
      queueLog("fatal", `Uncaught Error: ${event.error?.stack || event.message}`)
    }
    window.addEventListener("error", handleUncaughtError)

    // Flush batch every 30 seconds to protect SD card
    const flushInterval = setInterval(flushLogs, 30000)

    return () => {
      console.log = originalLog
      console.warn = originalWarn
      console.error = originalError
      clearInterval(flushInterval)
      window.removeEventListener("error", handleUncaughtError)
    }
  }, [])

  return null
}