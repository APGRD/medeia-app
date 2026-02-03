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
 * Search API Routes
 * Handles global search across all content types
 */

import express from 'express'
import { createExistDbClient } from '../config/existdb.js'

const router = express.Router()

/**
 * GET /api/search?q=query
 * Search across recordings and transcriptions
 */
router.get('/', async (req, res, next) => {
  try {
    const { q } = req.query
    
    if (!q) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Search query parameter "q" is required',
        usage: '/api/search?q=<search-term>'
      })
    }
    
    const client = createExistDbClient()
    
    // Search transcriptions (eXist-db has full-text search for this)
    const transcriptionResults = await client.get(`/api/search?q=${encodeURIComponent(q)}`)
    
    // For recordings, we'll do a simple filter
    // TODO: Implement full-text search in eXist-db for recordings
    const recordingsResponse = await client.get('/api/recordings')
    const query = q.toLowerCase()
    const recordingResults = recordingsResponse.data.recordings?.filter(rec => 
      rec.title?.toLowerCase().includes(query) ||
      rec.description?.toLowerCase().includes(query) ||
      rec.metadata?.venue?.toLowerCase().includes(query) ||
      rec.metadata?.director?.toLowerCase().includes(query)
    ) || []
    
    // Combine results
    const response = {
      query: q,
      timestamp: new Date().toISOString(),
      results: {
        recordings: {
          count: recordingResults.length,
          items: recordingResults
        },
        transcriptions: {
          count: transcriptionResults.data.results?.length || 0,
          items: transcriptionResults.data.results || []
        }
      },
      totalCount: recordingResults.length + (transcriptionResults.data.results?.length || 0)
    }
    
    res.json(response)
  } catch (error) {
    next(createError(error, 'Search failed'))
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
