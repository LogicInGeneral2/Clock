import { DailyPrayerTime } from "@/types/DailyPrayerTimeType"
import moment from "moment"

// This is required because the CSV uses 12-hour formatting without AM/PM
export function inferMomentTime(time: string, prayerIndex: number): moment.Moment {
  const parsedTime = moment(time, ["h:mm", "hh:mm"])
  
  // Index 0 (Fajr) and 1 (Syuruk) are AM
  if (prayerIndex <= 1) {
    return parsedTime.hour() >= 0 && parsedTime.hour() < 12
      ? parsedTime
      : parsedTime.subtract(12, "hours")
  } else {
    // Index 2+ (Zuhr onwards) are PM
    return parsedTime.hour() < 12 ? parsedTime.add(12, "hours") : parsedTime
  }
}

export function getCurrentPrayer(today: DailyPrayerTime) {
  const currentTime = moment()
  const congregationTimes = [
    today.fajr.congregation_start,
    today.syuruk.congregation_start,
    today.zuhr.congregation_start,
    today.asr.congregation_start,
    today.maghrib.congregation_start,
    today.isha.congregation_start,
  ]
  const prayerNames = ["Fajr", "Syuruk", "Zuhr", "Asr", "Maghrib", "Isha"]

  let currentPrayerIndex = -1;

  // Clean, chronological check
  for (let i = 0; i < congregationTimes.length; i++) {
    const prayerTime = inferMomentTime(congregationTimes[i], i)
    if (prayerTime.isSameOrBefore(currentTime)) {
      currentPrayerIndex = i;
    } else {
      // Since prayers are chronological, if this one is in the future, we stop checking
      break; 
    }
  }

  return {
    prayerIndex: currentPrayerIndex,
    prayerName: currentPrayerIndex >= 0 ? prayerNames[currentPrayerIndex] : "None",
  }
}

export function getNextPrayer(today: DailyPrayerTime) {
  const currentTime = moment()
  const congregationTimes = [
    today.fajr.congregation_start,
    today.syuruk.congregation_start,
    today.zuhr.congregation_start,
    today.asr.congregation_start,
    today.maghrib.congregation_start,
    today.isha.congregation_start,
  ]

  let nextPrayer = {
    today: false,
    prayerIndex: 0,
  }

  for (let i = 0; i < congregationTimes.length; i++) {
    const prayerTime = inferMomentTime(congregationTimes[i], i)
    if (currentTime.isBefore(prayerTime)) {
      nextPrayer = {
        today: true,
        prayerIndex: i,
      }
      break;
    }
  }

  return nextPrayer
}