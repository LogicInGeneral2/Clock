import { DailyPrayerTime, UpcomingPrayerTimes } from "@/types/DailyPrayerTimeType"
import { find } from "lodash"
import moment from "moment"
import fs from "node:fs"
import path from "node:path"
import Papa from "papaparse"

const DAY_FOR_UPCOMING = Number.parseInt(process.env?.UPCOMING_PRAYER_DAY ?? "3")

// Reads and parses the local CSV file
export async function getMosqueData() {
  const filePath = path.join(process.cwd(), 'mosque-data.csv')
  const fileContents = fs.readFileSync(filePath, 'utf8')
  
  const parsed = Papa.parse(fileContents, { header: true, skipEmptyLines: true })
  
  const prayer_times: DailyPrayerTime[] = parsed.data.map((row: any) => ({
    month: row.month,
    month_label: moment(row.month, "M").format("MMMM"), 
    day_of_month: row.day_of_month,
    sunrise_start: row.fajr_start, 
    fajr: { start: row.fajr_start, congregation_start: row.fajr_start },
    syuruk: { start: row.syuruk_start, congregation_start: row.syuruk_start },
    zuhr: { start: row.zuhr_start, congregation_start: row.zuhr_start },
    asr: { start: row.asr_start, congregation_start: row.asr_start },
    maghrib: { start: row.maghrib_start, congregation_start: row.maghrib_start },
    isha: { start: row.isha_start, congregation_start: row.isha_start }
  }))

  return { prayer_times }
}

export async function getPrayerTimeForDayMonth(day_of_month: string, month: string): Promise<DailyPrayerTime> {
  const { prayer_times } = await getMosqueData()
  return find(prayer_times, { day_of_month, month }) ?? prayer_times[0]
}

export async function getPrayerTimesForToday(): Promise<DailyPrayerTime> {
  const date = moment()
  return getPrayerTimeForDayMonth(date.format("D"), date.format("M"))
}

export async function getPrayerTimesForTomorrow(): Promise<DailyPrayerTime> {
  const date = moment().add(1, "day")
  return getPrayerTimeForDayMonth(date.format("D"), date.format("M"))
}

export async function getPrayerTimesForUpcomingDays(days: number = DAY_FOR_UPCOMING): Promise<UpcomingPrayerTimes[]> {
  let data = []
  for (let index = 1; index <= days; index++) {
    let times: UpcomingPrayerTimes = {
      ...(await getPrayerTimeForDayMonth(
        moment().add(index, "day").format("D"),
        moment().add(index, "day").format("M"),
      )),
      display_date: moment().add(index, "day").format("ddd D MMM"),
      display_day_label: moment().add(index, "day").format("ddd"),
    }
    data.push(times)
  }
  return data
}

export async function getAllPrayerTimes(): Promise<DailyPrayerTime[]> {
  const { prayer_times } = await getMosqueData()
  return prayer_times
}