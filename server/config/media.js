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
 * Media Paths Configuration
 *
 * Centralises filesystem paths for all media assets (videos, thumbnails,
 * and ffmpeg caches). Set MEDIA_BASE_DIR in the environment to override
 * the default project-relative location – this lets production point at
 * a different mount or directory than development.
 */

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })

const PROJECT_ROOT = path.resolve(__dirname, '..', '..')

const MEDIA_BASE_DIR = process.env.MEDIA_BASE_DIR
  ? path.resolve(process.env.MEDIA_BASE_DIR)
  : path.join(PROJECT_ROOT, 'media')

export const mediaPaths = {
  base: MEDIA_BASE_DIR,
  videos: path.join(MEDIA_BASE_DIR, 'videos'),
  thumbnails: path.join(MEDIA_BASE_DIR, 'thumbnails'),
  stripCache: path.join(MEDIA_BASE_DIR, 'strip-cache'),
  frameCache: path.join(MEDIA_BASE_DIR, 'frame-cache'),
}
