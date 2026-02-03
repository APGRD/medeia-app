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
 * Thumbnail Generation Script
 *
 * Scans a videos directory and generates JPEG thumbnail images
 * for each video file using ffmpeg.
 *
 * Usage:
 *   node scripts/generate-thumbnails.js [--videos <dir>] [--output <dir>] [--timestamp <HH:MM:SS>] [--force]
 *
 * Options:
 *   --videos <dir>      Path to video files (default: ../media/videos)
 *   --output <dir>      Path to write thumbnails (default: ../media/thumbnails)
 *   --timestamp <time>  Timestamp to extract frame at (default: 00:00:40)
 *   --width <px>        Thumbnail width in pixels (default: 640)
 *   --force             Regenerate thumbnails even if they already exist
 */

import { execFile } from 'node:child_process'
import { readdir, mkdir, access } from 'node:fs/promises'
import path from 'node:path'
import { mediaPaths } from '../config/media.js'

const SUPPORTED_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.avi', '.mkv', '.m4v'])

function parseArgs(argv) {
  const args = {
    videosDir: mediaPaths.videos,
    outputDir: mediaPaths.thumbnails,
    timestamp: '00:00:40',
    width: 640,
    force: false,
  }

  for (let i = 2; i < argv.length; i++) {
    switch (argv[i]) {
      case '--videos':
        args.videosDir = path.resolve(argv[++i])
        break
      case '--output':
        args.outputDir = path.resolve(argv[++i])
        break
      case '--timestamp':
        args.timestamp = argv[++i]
        break
      case '--width':
        args.width = parseInt(argv[++i], 10)
        break
      case '--force':
        args.force = true
        break
      default:
        console.warn(`Unknown argument: ${argv[i]}`)
    }
  }

  return args
}

function generateThumbnail(inputPath, outputPath, timestamp, width) {
  return new Promise((resolve, reject) => {
    const ffmpegArgs = [
      '-i', inputPath,
      '-ss', timestamp,
      '-vframes', '1',
      '-vf', `scale=${width}:-1`,
      '-q:v', '5',
      '-y',
      outputPath,
    ]

    execFile('ffmpeg', ffmpegArgs, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`ffmpeg failed for ${inputPath}: ${error.message}`))
      } else {
        resolve(outputPath)
      }
    })
  })
}

async function fileExists(filePath) {
  try {
    await access(filePath)
    return true
  } catch {
    return false
  }
}

async function main() {
  const args = parseArgs(process.argv)

  console.log('Thumbnail Generation')
  console.log('====================')
  console.log(`Videos directory:  ${args.videosDir}`)
  console.log(`Output directory:  ${args.outputDir}`)
  console.log(`Timestamp:         ${args.timestamp}`)
  console.log(`Width:             ${args.width}px`)
  console.log(`Force regenerate:  ${args.force}`)
  console.log()

  if (!(await fileExists(args.videosDir))) {
    console.error(`Error: Videos directory not found: ${args.videosDir}`)
    process.exit(1)
  }

  await mkdir(args.outputDir, { recursive: true })

  const files = await readdir(args.videosDir)
  const videoFiles = files.filter(f => SUPPORTED_EXTENSIONS.has(path.extname(f).toLowerCase()))

  if (videoFiles.length === 0) {
    console.log('No video files found.')
    return
  }

  console.log(`Found ${videoFiles.length} video file(s).
`)

  let generated = 0
  let skipped = 0
  let failed = 0

  for (const file of videoFiles) {
    const basename = path.basename(file, path.extname(file))
    const inputPath = path.join(args.videosDir, file)
    const outputPath = path.join(args.outputDir, `${basename}.jpg`)

    if (!args.force && (await fileExists(outputPath))) {
      console.log(`  SKIP  ${file} (thumbnail already exists)`)
      skipped++
      continue
    }

    try {
      await generateThumbnail(inputPath, outputPath, args.timestamp, args.width)
      console.log(`  OK    ${file} -> ${basename}.jpg`)
      generated++
    } catch (err) {
      console.error(`  FAIL  ${file}: ${err.message}`)
      failed++
    }
  }

  console.log()
  console.log(`Done. Generated: ${generated}, Skipped: ${skipped}, Failed: ${failed}`)
}

main()
