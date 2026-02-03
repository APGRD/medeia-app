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
 * Express Middleware Server for APGRD Medeia
 * 
 * This server acts as middleware between the Vue.js frontend and eXist-db
 */

import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import recordingsRouter from './routes/recordings.js'
import transcriptionsRouter from './routes/transcriptions.js'
import searchRouter from './routes/search.js'
import framesRouter from './routes/frames.js'
import { mediaPaths } from './config/media.js'

// Load environment variables
dotenv.config()

const app = express()
const PORT = process.env.PORT || 3000

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5174',
  credentials: true,
  exposedHeaders: ['X-Strip-Meta'],
}))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Static file serving for media assets
app.use('/media/thumbnails', express.static(mediaPaths.thumbnails))
app.use('/media/videos', express.static(mediaPaths.videos))
app.use('/media/strip-cache', express.static(mediaPaths.stripCache))
app.use('/media/frame-cache', express.static(mediaPaths.frameCache))

// Request logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString()
  console.log(`[${timestamp}] ${req.method} ${req.path}`)
  next()
})

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'medeia-server',
    timestamp: new Date().toISOString(),
    existdb: {
      url: process.env.EXISTDB_BASE_URL,
      connected: true // TODO: Add actual health check
    }
  })
})

// API Info endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'APGRD Medeia API Server',
    version: '1.0.0',
    description: 'Express middleware for eXist-db backend',
    endpoints: {
      recordings: '/api/recordings',
      transcriptions: '/api/transcriptions',
      search: '/api/search',
      health: '/health'
    }
  })
})

// API Routes
app.use('/api/recordings', recordingsRouter)
app.use('/api/transcriptions', transcriptionsRouter)
app.use('/api/search', searchRouter)
app.use('/api/frames', framesRouter)

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    timestamp: new Date().toISOString()
  })
})

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err)
  
  const statusCode = err.statusCode || 500
  const message = err.message || 'Internal Server Error'
  
  res.status(statusCode).json({
    error: err.name || 'Error',
    message: message,
    timestamp: new Date().toISOString(),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  })
})

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║   APGRD Medeia Express Server              ║
╚════════════════════════════════════════════╝

Server running on: http://localhost:${PORT}
Environment: ${process.env.NODE_ENV || 'development'}
Media dir:   ${mediaPaths.base}
ExistDB URL: ${process.env.EXISTDB_BASE_URL}

Available endpoints:
  - GET  /health
  - GET  /api/recordings
  - GET  /api/recordings/:id
  - GET  /api/transcriptions
  - GET  /api/transcriptions/:id
  - GET  /api/transcriptions/:id/tei
  - GET  /api/search?q=<query>
  - GET  /api/frames/strip?video=&start=&end=
  - GET  /api/frames/single?video=&timestamp=

Press Ctrl+C to stop
  `)
})

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server')
  server.close(() => {
    console.log('HTTP server closed')
  })
})
