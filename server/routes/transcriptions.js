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
 * Transcriptions API Routes
 * Handles all transcription-related endpoints
 */

import express from 'express'
import path from 'path'
import { XMLParser } from 'fast-xml-parser'
import { createExistDbClient } from '../config/existdb.js'

const router = express.Router()

/**
 * Derive videoUrl and thumbnailUrl from a transcription's mediaUrl.
 * mediaUrl from eXist-db is just a filename (e.g. "medea-rnt-2014.mp4"),
 * so we build the full paths by convention.
 */
function addMediaUrls(transcription) {
  if (transcription && transcription.mediaUrl) {
    const filename = transcription.mediaUrl
    const basename = path.basename(filename, path.extname(filename))
    transcription.videoUrl = `/media/videos/${filename}`
    transcription.thumbnailUrl = `/media/thumbnails/${basename}.jpg`
  }
  return transcription
}

/**
 * GET /api/transcriptions
 * Get all transcriptions
 */
router.get('/', async (req, res, next) => {
  try {
    const client = createExistDbClient()
    const response = await client.get('/api/transcriptions')
    
    const data = response.data
    if (data.transcriptions && Array.isArray(data.transcriptions)) {
      data.transcriptions = data.transcriptions.map(addMediaUrls)
    }
    
    res.json(data)
  } catch (error) {
    next(createError(error, 'Failed to fetch transcriptions'))
  }
})

/**
 * GET /api/transcriptions/search?q=query
 * Search transcriptions
 * (must be defined before /:id to avoid being caught by the param route)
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
    const response = await client.get(`/api/search?q=${encodeURIComponent(q)}`)
    
    res.json(response.data)
  } catch (error) {
    next(createError(error, 'Failed to search transcriptions'))
  }
})

/**
 * GET /api/transcriptions/recording/:recordingId
 * Get transcription(s) for a specific recording
 * (must be defined before /:id to avoid being caught by the param route)
 */
router.get('/recording/:recordingId', async (req, res, next) => {
  try {
    const { recordingId } = req.params
    const client = createExistDbClient()
    
    // Get all transcriptions and filter by recording ID
    const response = await client.get('/api/transcriptions')
    
    const filtered = response.data.transcriptions?.filter(
      t => t.recordingId === recordingId
    ) || []
    
    if (filtered.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: `No transcriptions found for recording '${recordingId}'`
      })
    }
    
    res.json({
      recordingId,
      count: filtered.length,
      transcriptions: filtered
    })
  } catch (error) {
    next(createError(error, 'Failed to fetch transcriptions for recording'))
  }
})

/**
 * GET /api/transcriptions/:id/tei
 * Get raw TEI XML for a transcription
 */
router.get('/:id/tei', async (req, res, next) => {
  try {
    const { id } = req.params
    const client = createExistDbClient()
    
    // Request XML format from eXist-db
    const response = await client.get(`/api/transcriptions/${id}/tei`, {
      headers: {
        'Accept': 'application/xml'
      },
      responseType: 'text'
    })
    
    // Parse XML and return both parsed data and original XML
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      textNodeName: '#text',
      parseAttributeValue: true,
      parseTagValue: true,
      trimValues: true
    })
    
    const parsed = parser.parse(response.data)
    
    res.json({
      data: parsed,
      xml: response.data
    })
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({
        error: 'Not Found',
        message: `TEI document with id '${req.params.id}' not found`
      })
    }
    next(createError(error, 'Failed to fetch TEI document'))
  }
})

/**
 * GET /api/transcriptions/:id
 * Get a specific transcription by ID
 * (must be last — catches any single-segment path not matched above)
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    const client = createExistDbClient()
    const response = await client.get(`/api/transcriptions/${id}`)
    
    res.json(addMediaUrls(response.data))
  } catch (error) {
    if (error.response?.status === 404) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Transcription with id '${req.params.id}' not found`
      })
    }
    next(createError(error, 'Failed to fetch transcription'))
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
