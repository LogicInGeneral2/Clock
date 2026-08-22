"use client"
import { useEffect, useState } from "react"
import moment from "moment"

export default function BackgroundManager({ children, fajrTime, maghribTime }: Readonly<{ children: React.ReactNode, fajrTime: string, maghribTime: string }>) {
  const [bgImage, setBgImage] = useState("bg-[url('/images/morning.jpg')]")

  useEffect(() => {
    const checkTime = () => {
      const current = moment()
      const fajr = moment(fajrTime, ["h:mm", "hh:mm"]).subtract(12, "hours") // Ensure AM
      const maghrib = moment(maghribTime, ["h:mm", "hh:mm"]).add(12, "hours") // Ensure PM

      if (current.isBetween(fajr, maghrib)) {
        setBgImage("bg-[url('/images/morning.jpg')]")
      } else {
        setBgImage("bg-[url('/images/night.jpg')]")
      }
    }
    
    checkTime()
    const interval = setInterval(checkTime, 60 * 1000)
    return () => clearInterval(interval)
  }, [fajrTime, maghribTime])

  return (
    <div className={`min-h-screen bg-cover bg-center transition-all duration-1000 ${bgImage}`}>
      <div className="min-h-screen bg-black/30 w-full relative">
        {children}
      </div>
    </div>
  )
}