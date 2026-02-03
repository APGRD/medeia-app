/*
 * APGRD MedEIA web application, for search, browsing and analysis of video recordings and their TEI transcriptions
 * Copyright (C) 2026 APGRD
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 *
 *
 */
/**
 * Frame Extraction API Routes
 *
 * Provides on-demand ffmpeg-based frame extraction:
 *   GET /api/frames/strip  - thumbnail strip for a time range (event preview)
 *   GET /api/frames/single - single frame at a timestamp (WISE search)
 */

import express from 'express'
import { execFile } from 'node:child_process'
import { mkdir, access, readdir, unlink } from 'node:fs/promises'
import path from 'node:path'
import { mediaPaths } from '../config/media.js'

const VIDEOS_DIR = mediaPaths.videos
const STRIP_CACHE_DIR = mediaPaths.stripCache
const FRAME_CACHE_DIR = mediaPaths.frameCache

const SUPPORTED_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.avi', '.mkv', '.m4v'])
const FRAME_WIDTH = 200
const STRIP_QUALITY = 4
const SINGLE_FRAME_WIDTH = 640
const FFMPEG_CONCURRENCY = 2

const router = express.Router()

// ── Concurrency limiter ──────────────────────
// Prevents ffmpeg from overwhelming the system when multiple strip/frame
// requests arrive simultaneously (e.g. tooltip hover then click).

const ffmpegQueue = []
let ffmpegRunning = 0

function runWithConcurrencyLimit(fn) {
  return new Promise((resolve, reject) => {
    const task = () => {
      ffmpegRunning++
      fn().then(resolve, reject).finally(() => {
        ffmpegRunning--
        if (ffmpegQueue.length > 0) {
          const next = ffmpegQueue.shift()
          next()
        }
      })
    }

    if (ffmpegRunning < FFMPEG_CONCURRENCY) {
      task()
    } else {
      ffmpegQueue.push(task)
    }
  })
}

// ── In-flight deduplication ──────────────────
// If two requests arrive for the same cache key before the first finishes,
// the second waits for the first instead of spawning duplicate ffmpeg work.

const inflightStrips = new Map()

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true })
}

async function fileExists(filePath) {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

function resolveVideoPath(filename) {
  const sanitised = path.basename(filename)
  const ext = path.extname(sanitised).toLowerCase()
  if (!SUPPORTED_EXTENSIONS.has(ext)) return null
  return path.join(VIDEOS_DIR, sanitised)
}

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, { timeout: 30_000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`ffmpeg failed: ${err.message}
${stderr}`))
      else resolve({ stdout, stderr })
    })
  })
}

function probeHeight(imagePath) {
  return new Promise((resolve, reject) => {
    execFile('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=height',
      '-of', 'csv=p=0', imagePath,
    ], { timeout: 5_000 }, (err, stdout) => {
      if (err) reject(err)
      else resolve(parseInt(stdout.trim(), 10))
    })
  })
}

function computeFrameCount(durationSeconds) {
  if (durationSeconds <= 30) return 4
  if (durationSeconds <= 120) return 6
  if (durationSeconds <= 300) return 8
  return 12
}

/**
 * GET /api/frames/strip
 *
 * Query params:
 *   video  - video filename (e.g. "medea-rnt-2014.mp4")
 *   start  - start time in seconds
 *   end    - end time in seconds
 *   frames - (optional) number of frames to extract
 */
router.get('/strip', async (req, res, next) => {
  try {
    const { video, start: startStr, end: endStr, frames: framesStr } = req.query

    if (!video || startStr == null || endStr == null) {
      return res.status(400).json({ error: 'Missing required params: video, start, end' })
    }

    const videoPath = resolveVideoPath(video)
    if (!videoPath || !(await fileExists(videoPath))) {
      return res.status(404).json({ error: 'Video file not found' })
    }

    const start = parseFloat(startStr)
    const end = parseFloat(endStr)
    if (isNaN(start) || isNaN(end) || end <= start) {
      return res.status(400).json({ error: 'Invalid start/end times' })
    }

    const duration = end - start
    const frameCount = framesStr ? Math.min(Math.max(parseInt(framesStr, 10), 2), 16) : computeFrameCount(duration)

    await ensureDir(STRIP_CACHE_DIR)

    const basename = path.basename(video, path.extname(video))
    const cacheKey = `${basename}-${start.toFixed(1)}-${end.toFixed(1)}-${frameCount}`
    const stripPath = path.join(STRIP_CACHE_DIR, `${cacheKey}.jpg`)

    const timestamps = []
    for (let i = 0; i < frameCount; i++) {
      timestamps.push(start + (duration * i) / (frameCount - 1))
    }

    if (await fileExists(stripPath)) {
      const frameHeight = await probeHeight(stripPath)
      const meta = { timestamps, frameWidth: FRAME_WIDTH, frameHeight, frameCount }
      res.set('X-Strip-Meta', JSON.stringify(meta))
      return res.sendFile(stripPath)
    }

    // Deduplicate: if another request is already generating this strip, wait for it
    if (inflightStrips.has(cacheKey)) {
      await inflightStrips.get(cacheKey)
      const frameHeight = await probeHeight(stripPath)
      const meta = { timestamps, frameWidth: FRAME_WIDTH, frameHeight, frameCount }
      res.set('X-Strip-Meta', JSON.stringify(meta))
      return res.sendFile(stripPath)
    }

    const generatePromise = runWithConcurrencyLimit(async () => {
      const tmpDir = path.join(STRIP_CACHE_DIR, `tmp-${cacheKey}`)
      await ensureDir(tmpDir)

      try {
        const framePaths = []
        for (let i = 0; i < frameCount; i++) {
          const framePath = path.join(tmpDir, `frame-${String(i).padStart(3, '0')}.jpg`)
          framePaths.push(framePath)
          await ffmpeg([
            '-ss', String(timestamps[i]),
            '-i', videoPath,
            '-vframes', '1',
            '-vf', `scale=${FRAME_WIDTH}:trunc(${FRAME_WIDTH}/dar)`,
            '-q:v', String(STRIP_QUALITY),
            '-y',
            framePath,
          ])
        }

        const frameHeight = await probeHeight(framePaths[0])

        if (frameCount === 1) {
          const { rename } = await import('node:fs/promises')
          await rename(framePaths[0], stripPath)
        } else {
          const inputs = framePaths.flatMap(p => ['-i', p])
          await ffmpeg([
            ...inputs,
            '-filter_complex', `hstack=inputs=${frameCount}`,
            '-q:v', String(STRIP_QUALITY),
            '-y',
            stripPath,
          ])
        }

        return frameHeight
      } finally {
        const tmpFiles = await readdir(tmpDir).catch(() => [])
        for (const f of tmpFiles) await unlink(path.join(tmpDir, f)).catch(() => {})
        const { rmdir } = await import('node:fs/promises')
        await rmdir(tmpDir).catch(() => {})
      }
    })

    inflightStrips.set(cacheKey, generatePromise)
    try {
      const frameHeight = await generatePromise
      const meta = { timestamps, frameWidth: FRAME_WIDTH, frameHeight, frameCount }
      res.set('X-Strip-Meta', JSON.stringify(meta))
      res.sendFile(stripPath)
    } finally {
      inflightStrips.delete(cacheKey)
    }
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/frames/single
 *
 * Query params:
 *   video     - video filename
 *   timestamp - time in seconds
 *   width     - (optional) output width in pixels (default 640)
 */
router.get('/single', async (req, res, next) => {
  try {
    const { video, timestamp: tsStr, width: widthStr } = req.query

    if (!video || tsStr == null) {
      return res.status(400).json({ error: 'Missing required params: video, timestamp' })
    }

    const videoPath = resolveVideoPath(video)
    if (!videoPath || !(await fileExists(videoPath))) {
      return res.status(404).json({ error: 'Video file not found' })
    }

    const timestamp = parseFloat(tsStr)
    if (isNaN(timestamp) || timestamp < 0) {
      return res.status(400).json({ error: 'Invalid timestamp' })
    }

    const width = widthStr ? Math.min(Math.max(parseInt(widthStr, 10), 100), 1920) : SINGLE_FRAME_WIDTH

    await ensureDir(FRAME_CACHE_DIR)

    const basename = path.basename(video, path.extname(video))
    const cacheKey = `${basename}-${timestamp.toFixed(2)}-${width}`
    const framePath = path.join(FRAME_CACHE_DIR, `${cacheKey}.jpg`)

    if (await fileExists(framePath)) {
      return res.sendFile(framePath)
    }

    await runWithConcurrencyLimit(() =>
      ffmpeg([
        '-ss', String(timestamp),
        '-i', videoPath,
        '-vframes', '1',
        '-vf', `scale=${width}:trunc(${width}/dar)`,
        '-q:v', '3',
        '-y',
        framePath,
      ])
    )

    res.sendFile(framePath)
  } catch (err) {
    next(err)
  }
})

export default router
