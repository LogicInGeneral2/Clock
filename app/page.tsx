import Clock from "@/components/Clock/Clock"
import Date from "@/components/Date/Date"
import PrayerTimes from "@/components/PrayerTimes/PrayerTimes"
import ServiceWorker from "@/components/ServiceWorker/ServiceWorker"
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

  return (
    //<BackgroundManager fajrTime={today.fajr.start} maghribTime={today.maghrib.start}>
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
    //</BackgroundManager>
  )
}