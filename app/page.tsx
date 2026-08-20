import Clock from "@/components/Clock/Clock"
import Date from "@/components/Date/Date"
import PrayerTimes from "@/components/PrayerTimes/PrayerTimes"
import ServiceWorker from "@/components/ServiceWorker/ServiceWorker"
import { preloadAudioFiles } from "@/services/audio"
import {
  getPrayerTimesForToday,
  getPrayerTimesForTomorrow,
} from "@/services/MosqueDataService"
import type { DailyPrayerTime } from "@/types/DailyPrayerTimeType"
import type { Metadata } from "next"

export const dynamic = "force-dynamic";

// Hardcode the metadata for personal offline use
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Prayer Clock",
    description: "Personal offline prayer clock running on Raspberry Pi",
  }
}

export default async function Home() {
  const today: DailyPrayerTime = await getPrayerTimesForToday()
  const tomorrow: DailyPrayerTime = await getPrayerTimesForTomorrow()

  // Preload audio files
  preloadAudioFiles([
    "/audio/silent.mp3",
    "/audio/1.mp3",
    "/audio/2.mp3",
    "/audio/3.mp3",
    "/audio/4.mp3",
    "/audio/5.mp3",
    "/audio/6.mp3",
    "/audio/7.mp3",
    "/audio/8.mp3",
    "/audio/prayer.mp3",
    "/audio/prayer_fajr.mp3",
    "/audio/friday.mp3",
    "/audio/everyday.mp3",
    "/audio/fajr.mp3",
    "/audio/zuhr.mp3",
    "/audio/asr.mp3",
    "/audio/maghrib.mp3",
    "/audio/isha.mp3",
  ])

  return (
      <main className="md:p-5 relative">
        <div className="md:grid md:grid-cols-8">
          <div className="md:col-span-5">
            <div className="p-4 md:p-6">
              <Clock />
            </div>
            <div className="p-4 md:p-6">
              <Date />
            </div>
          </div>
          <div className="p-4 md:p-6 md:col-span-3">
            <PrayerTimes today={today} tomorrow={tomorrow} />
          </div>
        </div>
        <ServiceWorker />
      </main>
  )
}