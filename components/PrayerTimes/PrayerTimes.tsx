"use client"

import { useEffect, useState, useRef, useMemo } from "react"
import { getCurrentPrayer } from "@/services/PrayerTimeService"
import { DailyPrayerTime } from "@/types/DailyPrayerTimeType"
import moment from "moment"
import {
  cleanupAudio,
  playAudioWithPriority,
} from "@/services/audio"

// 1. Moved outside the component to prevent unnecessary re-creations and exhaustive-deps warnings
const inferMomentTime = (
  time: string,
  prayerIndex: number,
): moment.Moment => {
  const parsedTime = moment(time, ["h:mm", "hh:mm"])
  if (prayerIndex === 0) {
    // Fajr: Assume AM
    return parsedTime.hour() >= 0 && parsedTime.hour() < 12
      ? parsedTime
      : parsedTime.subtract(12, "hours")
  } else {
    // Other prayers: Assume PM
    return parsedTime.hour() < 12 ? parsedTime.add(12, "hours") : parsedTime
  }
}

// 2. Moved outside the component
const createTimingKey = (
  prayerLabel: string,
  type: string,
  time: moment.Moment,
): string => {
  return `${prayerLabel}-${type}-${time.format("YYYY-MM-DD-HH-mm-ss")}`
}

export default function PrayerTimes({
  today,
  tomorrow,
}: Readonly<{
  today: DailyPrayerTime
  tomorrow: DailyPrayerTime
}>) {
  
  // 3. Wrapped in useMemo so the array reference remains stable across renders
  const PrayerTimesArray = useMemo(() => [
    {
      label: "Fajr",
      data: today.fajr,
      tomorrow: tomorrow.fajr,
    },
    {
      label: "Syuruk",
      data: today.syuruk,
      tomorrow: tomorrow.syuruk,
    },
    {
      label: "Zuhr",
      data: today.zuhr,
      tomorrow: tomorrow.zuhr,
    },
    {
      label: "Asr",
      data: today.asr,
      tomorrow: tomorrow.asr,
    },
    {
      label: "Maghrib",
      data: today.maghrib,
      tomorrow: tomorrow.maghrib,
    },
    {
      label: "Isha",
      data: today.isha,
      tomorrow: tomorrow.isha,
    },
  ], [today, tomorrow])

  const [currentPrayerTime, setCurrentPrayerTime] = useState(
    getCurrentPrayer(today),
  )

  const prayerIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const audioIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const lastTriggeredRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    console.log("Setting up prayer time monitoring...")

    // Clear existing intervals
    if (prayerIntervalRef.current) clearInterval(prayerIntervalRef.current)
    if (audioIntervalRef.current) clearInterval(audioIntervalRef.current)

    // Reset triggered events for new day
    lastTriggeredRef.current.clear()

    prayerIntervalRef.current = setInterval(() => {
      setCurrentPrayerTime(getCurrentPrayer(today))
    }, 60 * 1000)

    audioIntervalRef.current = setInterval(() => {
      const currentTime = moment()

      PrayerTimesArray.forEach((prayer, index) => {
        try {
          const prayerTime = inferMomentTime(
            prayer.data.congregation_start,
            index,
          )

          // SYURUK SPECIFIC LOGIC
          if (prayer.label === "Syuruk") {
            const dhuhaTime = prayerTime.clone().add(30, "minutes")
            const dhuhaKey = createTimingKey("Dhuha", "main", dhuhaTime)
            if (currentTime.isSame(dhuhaTime, "second") && !lastTriggeredRef.current.has(dhuhaKey)) {
              lastTriggeredRef.current.add(dhuhaKey)
              playAudioWithPriority("/audio/dhuha.mp3", "prayer")
            }
            return // Skip standard prePrayer/prayer logic for Syuruk
          }

          // 20 minutes before prayer
          const prePrayerTime = prayerTime.clone().subtract(20, "minutes")
          const prePrayerKey = createTimingKey(
            prayer.label,
            "pre",
            prePrayerTime,
          )

          if (
            currentTime.isSame(prePrayerTime, "second") &&
            !lastTriggeredRef.current.has(prePrayerKey)
          ) {
            console.log(`Pre-prayer audio triggered for ${prayer.label}`)
            lastTriggeredRef.current.add(prePrayerKey)
            playAudioWithPriority(
              `/audio/${prayer.label.toLowerCase()}.mp3`,
              "prePrayer",
            ).catch((error) => {
              console.error(
                `Failed to play pre-prayer audio for ${prayer.label}:`,
                error,
              )
            })
          }

          // At prayer time
          const prayerKey = createTimingKey(prayer.label, "main", prayerTime)

          if (
            currentTime.isSame(prayerTime, "second") &&
            !lastTriggeredRef.current.has(prayerKey)
          ) {
            console.log(`Prayer audio triggered for ${prayer.label}`)
            lastTriggeredRef.current.add(prayerKey)
            const audioPath =
              prayer.label === "Fajr"
                ? "/audio/prayer_fajr.mp3"
                : "/audio/prayer.mp3"
            playAudioWithPriority(audioPath, "prayer").catch((error) => {
              console.error(
                `Failed to play prayer audio for ${prayer.label}:`,
                error,
              )
            })
          }

          // 60 minutes after prayer (for Isha only)
          if (prayer.label === "Isha") {
            const postIshaTime = prayerTime.clone().add(60, "minutes")
            const postIshaKey = createTimingKey("Isha", "post", postIshaTime)
            if (currentTime.isSame(postIshaTime, "second") && !lastTriggeredRef.current.has(postIshaKey)) {
              lastTriggeredRef.current.add(postIshaKey)
              playAudioWithPriority("/audio/friday.mp3", "postPrayer")
            }
          }
        } catch (error) {
          console.error(`Error processing ${prayer.label}:`, error)
        }
      })

      // 11:00 PM EVERYDAY LOGIC
      const everydayKey = createTimingKey("Everyday", "night", currentTime)
      if (currentTime.hour() === 23 && currentTime.minute() === 0 && currentTime.second() === 0 && !lastTriggeredRef.current.has(everydayKey)) {
        lastTriggeredRef.current.add(everydayKey)
        playAudioWithPriority("/audio/everyday.mp3", "postPrayer")
      }

      // Cleanup old triggered events (older than 2 minutes)
      const cutoffTime = currentTime.clone().subtract(2, "minutes")
      const keysToRemove = Array.from(lastTriggeredRef.current).filter(
        (key) => {
          const parts = key.split("-")
          if (parts.length >= 6) {
            const keyTime = moment(
              `${parts[2]}-${parts[3]}-${parts[4]} ${parts[5]}:${parts[6]}:${parts[7]}`,
              "YYYY-MM-DD HH:mm:ss",
            )
            return keyTime.isBefore(cutoffTime)
          }
          return false
        },
      )

      keysToRemove.forEach((key) => lastTriggeredRef.current.delete(key))
    }, 1000)

    return () => {
      console.log("Cleaning up prayer time monitoring...")
      if (prayerIntervalRef.current) {
        clearInterval(prayerIntervalRef.current)
        prayerIntervalRef.current = null
      }
      if (audioIntervalRef.current) {
        clearInterval(audioIntervalRef.current)
        audioIntervalRef.current = null
      }
      cleanupAudio()
    }
  }, [today, PrayerTimesArray]) // 4. Added PrayerTimesArray to the dependency array

  return (
    <table className="text-white mx-auto table-auto border-collapse border-none w-full">
      <thead>
        <tr className="text-center [&>*]:p-2 md:[&>*]:p-8 md:[&>*]:border [&>*]:border-mosqueGreen-dark [&>th]:border-t-0 [&>th:last-of-type]:border-r-0">
          <th className="sr-only">Prayer time</th>
          <th className="sr-only">Waktu Solat</th>
        </tr>
      </thead>
      <tbody>
        {PrayerTimesArray.map((prayer, index) => (
          <tr
            key={prayer.label}
            className="
              text-center
              [&>*]:p-3
              md:[&>*]:p-6
              md:[&>*]:border md:[&>*]:border-b-0 [&>*]:border-mosqueGreen-dark
              md:[&>th]:w-20
              [&>th]:border-l-0
              [&>td:last-of-type]:border-r-0
              border border-mosqueGreen-dark border-l-0 border-r-0
              last-of-type:border-b-0"
          >
            <th className="text-left text-xl md:text-5xl md:text-right">
              {prayer.label}
            </th>
            <td className="font-bold text-xl md:text-6xl">
              <span
                className={
                  currentPrayerTime.prayerIndex === index
                    ? "underline decoration-mosqueGreen-highlight underline-offset-8"
                    : ""
                }
              >
                {moment(prayer.data.congregation_start, ["HH:mm"]).format(
                  "h:mm",
                )}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}