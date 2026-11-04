import { Howl, Howler } from "howler"

export type AudioPriority = "prayer" | "prePrayer" | "postPrayer" | "hourly"

const priorityOrder: Record<AudioPriority, number> = {
  prayer: 1,
  prePrayer: 2,
  postPrayer: 3,
  hourly: 4,
}

let audioCache: Record<string, Howl> = {}
let currentHowl: Howl | null = null
let currentPriority: number = Infinity
let silentLoop: Howl | null = null
let contextMonitorInterval: NodeJS.Timeout | null = null
let heartbeatInterval: NodeJS.Timeout | null = null
let audioWatchdog: NodeJS.Timeout | null = null
let isAudioEnabled = false

// Enhanced audio context management
const ensureAudioContext = async (): Promise<boolean> => {
  try {
    const audioContext = Howler.ctx
    if (audioContext.state === "suspended") {
      console.log("Attempting to resume suspended AudioContext...")
      await audioContext.resume()
      
      if (audioContext.state === "suspended") {
        console.log("AudioContext still suspended, attempting alternative approach...")
        const testHowl = new Howl({
          src: ["/audio/silent.mp3"],
          volume: 0,
          format: ["mp3"],
        })
        testHowl.play()
        setTimeout(() => {
          testHowl.stop()
          testHowl.unload()
        }, 100)
        await audioContext.resume()
      }
    }
    return audioContext.state === "running"
  } catch (error) {
    console.error("Failed to ensure AudioContext:", error)
    return false
  }
}

// More aggressive audio context monitoring
export const monitorAudioContext = (): (() => void) => {
  if (contextMonitorInterval) {
    clearInterval(contextMonitorInterval)
  }
  
  contextMonitorInterval = setInterval(async () => {
    const audioContext = Howler.ctx
    if (audioContext.state !== "running") {
      const resumed = await ensureAudioContext()
      if (resumed && silentLoop && !silentLoop.playing()) {
        console.log("Restarting silent loop after context resume...")
        silentLoop.play()
      }
    }
  }, 30 * 1000)

  return () => {
    if (contextMonitorInterval) {
      clearInterval(contextMonitorInterval)
      contextMonitorInterval = null
    }
  }
}

// Improved audio heartbeat with shorter duration
const startAudioHeartbeat = (): void => {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval)
  }
  
  heartbeatInterval = setInterval(async () => {
    if (!isAudioEnabled) return
    try {
      const heartbeat = new Howl({
        src: ["/audio/silent.mp3"],
        volume: 0,
        format: ["mp3"],
        onloaderror: () => {
          console.warn("Heartbeat audio failed to load")
        },
      })
      const playId = heartbeat.play()
      
      setTimeout(() => {
        heartbeat.stop(playId)
        heartbeat.unload()
      }, 3000)
    } catch (error) {
      console.error("Audio heartbeat failed:", error)
    }
  }, 5 * 60 * 1000)
}

export const keepAudioContextAlive = (): Howl => {
  if (silentLoop) {
    silentLoop.stop()
    silentLoop.unload()
  }

  // Use a shorter silent audio file (1-3 seconds recommended)
  silentLoop = new Howl({
    src: ["/audio/silent.mp3"],
    loop: true,
    volume: 0,
    format: ["mp3"],
    onloaderror: (id, error) => {
      console.error("Failed to load silent audio:", error)
      silentLoop = null
    },
    onplay: () => {
      console.log("Silent loop started successfully")
      isAudioEnabled = true
    },
    onstop: () => {
      console.log("Silent loop stopped")
    },
  })
  
  silentLoop.play()
  monitorAudioContext()
  startAudioHeartbeat()
  
  return silentLoop
}

export const playAudioWithPriority = async (
  audioPath: string,
  priority: AudioPriority,
  volume: number = 1.0,
): Promise<void> => {
  if (!priorityOrder[priority]) return

  const contextReady = await ensureAudioContext()
  if (!contextReady) {
    console.error(`AudioContext failed for ${audioPath}`)
    return
  }

  const newPriority = priorityOrder[priority]

  // Clear any existing watchdog timer
  const clearWatchdog = () => {
    if (audioWatchdog) {
      clearInterval(audioWatchdog)
      audioWatchdog = null
    }
  }

  // STRICT CLASHING RULE
  if (currentHowl?.playing() && currentHowl !== silentLoop) {
    if (currentPriority <= newPriority) {
      console.warn(`Blocked ${audioPath} (Priority ${newPriority}). Currently playing Priority ${currentPriority}.`)
      return 
    } else {
      console.log(`Interrupting current audio for higher priority: ${audioPath}`)
      clearWatchdog()
      currentHowl.stop()
      currentHowl.off("end")
      currentHowl.off("playerror")
      currentHowl.off("loaderror")
      currentHowl.off("stop")
      currentHowl = null
    }
  }

  // MAGIC FIX: html5: true forces disk streaming instead of RAM decoding
  if (!audioCache[audioPath]) {
    audioCache[audioPath] = new Howl({
      src: [audioPath],
      preload: true,
      format: ["mp3"],
      html5: true, 
    })
  }

  currentHowl = audioCache[audioPath]
  currentHowl.volume(Math.max(0, Math.min(1, volume)))
  currentPriority = newPriority

  console.log(`Attempting to play ${audioPath} [Priority: ${priority}]`)
  const playId = currentHowl.play()

  // EXPLICIT ID BINDINGS
  currentHowl.once("loaderror", (id, error) => {
    console.error(`AUDIO LOAD FATAL: Failed to load ${audioPath}. Error: ${error}`)
    clearWatchdog()
    currentHowl = null
    currentPriority = Infinity
  }, playId)

  currentHowl.once("playerror", (id, error) => {
    console.error(`AUDIO PLAY FATAL: Blocked from playing ${audioPath}. Error: ${error}`)
    clearWatchdog()
    currentHowl = null
    currentPriority = Infinity
  }, playId)

  currentHowl.once("stop", () => {
    console.warn(`AUDIO INTERRUPTED: ${audioPath} was stopped prematurely.`)
    clearWatchdog()
  }, playId)

  currentHowl.once("end", () => {
    console.log(`AUDIO SUCCESS: ${audioPath} completed naturally.`)
    clearWatchdog()
    
    // MEMORY LEAK PREVENTION: Unload random/hourly chimes from RAM after they finish
    if (priority === "hourly" && audioCache[audioPath]) {
      audioCache[audioPath].unload()
      delete audioCache[audioPath]
    }
    
    currentHowl = null
    currentPriority = Infinity
  }, playId)

  // WATCHDOG TIMER: Detects silent hardware freezes
  let lastSeekPosition = -1
  audioWatchdog = setInterval(() => {
    if (currentHowl && currentHowl.playing(playId)) {
      const currentSeek = currentHowl.seek(playId) as number
      
      if (currentSeek === lastSeekPosition) {
        console.error(`AUDIO STALLED: ${audioPath} abruptly froze at ${currentSeek}s due to hardware/browser dropout.`)
        currentHowl.stop(playId) // This forcefully triggers the "stop" listener above
        clearWatchdog()
      } else {
        lastSeekPosition = currentSeek
      }
    }
  }, 5000)
}

// Enhanced cleanup with proper interval clearing
export const cleanupAudio = (): void => {
  console.log("Cleaning up audio resources...")
  
  // Clear intervals
  if (contextMonitorInterval) {
    clearInterval(contextMonitorInterval)
    contextMonitorInterval = null
  }
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval)
    heartbeatInterval = null
  }
  if (audioWatchdog) {
    clearInterval(audioWatchdog)
    audioWatchdog = null
  }

  // Stop and unload all cached audio
  Object.keys(audioCache).forEach((key) => {
    audioCache[key].stop()
    audioCache[key].unload()
    delete audioCache[key]
  })
  
  // Stop silent loop
  if (silentLoop) {
    silentLoop.stop()
    silentLoop.unload()
    silentLoop = null
  }
  
  // Stop current audio
  if (currentHowl) {
    currentHowl.stop()
    currentHowl = null
  }
  
  currentPriority = Infinity
  isAudioEnabled = false
  Howler.unload()
}

// Add visibility change handler
export const handleVisibilityChange = async (): Promise<void> => {
  if (!document.hidden && isAudioEnabled) {
    console.log("Tab became visible, ensuring audio context...")
    const contextReady = await ensureAudioContext()
    if (contextReady && silentLoop && !silentLoop.playing()) {
      console.log("Restarting silent loop after visibility change...")
      silentLoop.play()
    }
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", handleVisibilityChange)
}