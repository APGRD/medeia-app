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
 * Recordings API Routes
 * Handles all recording-related endpoints
 */

import express from 'express'
import path from 'path'
import { createExistDbClient } from '../config/existdb.js'

const router = express.Router()

/**
 * Derive a thumbnailUrl from a recording's videoUrl by convention.
 * e.g. /videos/medea-rnt-2014.mp4 -> /thumbnails/medea-rnt-2014.jpg
 */
function addThumbnailUrl(recording) {
  if (recording && recording.videoUrl) {
    const basename = path.basename(recording.videoUrl, path.extname(recording.videoUrl))
    recording.thumbnailUrl = `/media/thumbnails/${basename}.jpg`
  }
  return recording
}

/**
 * GET /api/recordings
 * Get all recordings
 */
router.get('/', async (req, res, next) => {
  try {
    const client = createExistDbClient()
    const response = await client.get('/api/recordings')
    
    const data = response.data
    if (data.recordings && Array.isArray(data.recordings)) {
      data.recordings = data.recordings.map(addThumbnailUrl)
    }
    
    res.json(data)
  } catch (error) {
    next(createError(error, 'Failed to fetch recordings'))
  }
})

/**
 * GET /api/recordings/:id
 * Get a specific recording by ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    const client = createExistDbClient()
    const response = await client.get(`/api/recordings/${id}`)
    
    res.json(addThumbnailUrl(response.data))
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Recording with id '${req.params.id}' not found`
      })
    }
    next(createError(error, 'Failed to fetch recording'))
  }
})

/**
 * GET /api/recordings/:id/metadata
 * Get metadata for a specific recording
 */
router.get('/:id/metadata', async (req, res, next) => {
  try {
    const { id } = req.params
    const client = createExistDbClient()
    
    // Get the full recording and extract metadata
    const response = await client.get(`/api/recordings/${id}`)
    
    if (response.data && response.data.metadata) {
      res.json({
        id: response.data.id,
        metadata: response.data.metadata
      })
    } else {
      res.status(404).json({
        error: 'Not Found',
        message: 'Metadata not found for this recording'
      })
    }
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Recording with id '${req.params.id}' not found`
      })
    }
    next(createError(error, 'Failed to fetch recording metadata'))
  }
})

/**
 * GET /api/recordings/search?q=query
 * Search recordings
 */
router.get('/search', async (req, res, next) => {
  try {
    const { q } = req.query
    
    if (!q) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Search query parameter "q" is required'
      })
    }
    
    const client = createExistDbClient()
    // For now, get all recordings and filter client-side
    // TODO: Implement server-side search in eXist-db
    const response = await client.get('/api/recordings')
    
    const query = q.toLowerCase()
    const filtered = response.data.recordings?.filter(rec => 
      rec.title?.toLowerCase().includes(query) ||
      rec.description?.toLowerCase().includes(query) ||
      rec.metadata?.venue?.toLowerCase().includes(query)
    ) || []
    
    res.json({
      query: q,
      count: filtered.length,
      recordings: filtered
    })
  } catch (error) {
    next(createError(error, 'Failed to search recordings'))
  }
})

/**
 * Helper function to create consistent error objects
 */
function createError(error, message) {
  const err = new Error(message)
  err.statusCode = error.response?.status || 500
  err.originalError = error.message
  return err
}

export default router
