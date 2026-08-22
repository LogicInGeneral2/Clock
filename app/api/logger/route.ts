import fs from "node:fs"
import path from "node:path"

export async function POST(req: Request) {
  try {       
    const { level, message } = await req.json()
    const dateStr = new Date().toISOString().split("T")[0]
    const logDir = path.join(process.cwd(), "logs")

    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir)
    }

    const logFile = path.join(logDir, `clock-${dateStr}.log`)
    const logLine = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}\n`
    fs.appendFileSync(logFile, logLine)

    // Garbage Collection: Delete logs older than 7 days
    const files = fs.readdirSync(logDir)
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000

    files.forEach((file) => {
      const filePath = path.join(logDir, file)
      const stat = fs.statSync(filePath)
      if (stat.mtimeMs < sevenDaysAgo) {
        fs.unlinkSync(filePath)
      }
    })

    return Response.json({ success: true })
  } catch (error) {
    return Response.json({ success: false }, { status: 500 })
  }
}