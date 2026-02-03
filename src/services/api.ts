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
 * API Service Layer for ExistDB Backend
 * 
 * This service provides an abstraction layer for communicating with the ExistDB backend.
 * It handles HTTP requests and transforms XML responses to JavaScript objects.
 */

import { XMLParser } from 'fast-xml-parser'

const API_BASE_URL = import.meta.env.PROD
  ? (import.meta.env.VITE_API_BASE_URL || '')
  : ''

// Type definitions
interface ApiFetchOptions extends RequestInit {
  headers?: Record<string, string>
}

export interface ParsedXMLResult {
  data: any          // The parsed JavaScript object
  xml: string        // The original XML string
}

/**
 * Base fetch wrapper with error handling
 */
async function apiFetch(endpoint: string, options: ApiFetchOptions = {}): Promise<any> {
  const url = `${API_BASE_URL}${endpoint}`
  
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/xml')) {
      const text = await response.text()
      return parseXMLResponse(text)
    }

    return await response.json()
  } catch (error) {
    console.error('API Error:', error)
    throw error
  }
}

/**
 * Parse XML response to JavaScript object using fast-xml-parser
 * Keeps both the parsed object and original XML string for flexibility
 */
function parseXMLResponse(xmlString: string): ParsedXMLResult {
  const parser = new XMLParser({
    ignoreAttributes: false,           // Keep XML attributes
    attributeNamePrefix: '@_',         // Prefix for attributes (e.g., @_id)
    textNodeName: '#text',            // Name for text content
    parseAttributeValue: true,         // Parse attribute values to correct types
    parseTagValue: true,               // Parse tag values to correct types
    trimValues: true,                  // Trim whitespace
    cdataPropName: '__cdata',         // Property name for CDATA content
    allowBooleanAttributes: true,      // Support boolean attributes
  })
  
  return {
    data: parser.parse(xmlString),
    xml: xmlString
  }
}

/**
 * Recordings Service
 */
export const recordingsService = {
  async getAll(): Promise<any> {
    return apiFetch('/api/recordings')
  },

  async getById(id: string): Promise<any> {
    return apiFetch(`/api/recordings/${id}`)
  },

  async search(query: string): Promise<any> {
    return apiFetch(`/api/recordings/search?q=${encodeURIComponent(query)}`)
  },

  async getMetadata(id: string): Promise<any> {
    return apiFetch(`/api/recordings/${id}/metadata`)
  }
}

/**
 * Transcriptions Service
 */
export const transcriptionsService = {
  async getAll(): Promise<any> {
    return apiFetch('/api/transcriptions')
  },

  async getById(id: string): Promise<any> {
    return apiFetch(`/api/transcriptions/${id}`)
  },

  async getByRecordingId(recordingId: string): Promise<any> {
    return apiFetch(`/api/transcriptions/recording/${recordingId}`)
  },

  async search(query: string): Promise<any> {
    return apiFetch(`/api/transcriptions/search?q=${encodeURIComponent(query)}`)
  },

  async getTEI(id: string): Promise<ParsedXMLResult> {
    // Returns both parsed TEI object and original XML string
    return apiFetch(`/api/transcriptions/${id}/tei`, {
      headers: { 'Accept': 'application/xml' }
    })
  }
}

/**
 * Frame Extraction Service
 */
export interface StripMeta {
  timestamps: number[]
  frameWidth: number
  frameHeight: number
  frameCount: number
}

export const framesService = {
  getStripUrl(video: string, start: number, end: number, frames?: number): string {
    const params = new URLSearchParams([
      ['video', video],
      ['start', String(start)],
      ['end', String(end)],
    ])
    if (frames != null) {
      params.set('frames', String(frames))
    }
    return `${API_BASE_URL}/api/frames/strip?${params}`
  },

  async getStrip(video: string, start: number, end: number, frames?: number, signal?: AbortSignal): Promise<{ url: string; meta: StripMeta }> {
    const apiUrl = this.getStripUrl(video, start, end, frames)
    const response = await fetch(apiUrl, { signal })
    if (!response.ok) {
      throw new Error(`Failed to fetch strip: ${response.status}`)
    }

    const metaHeader = response.headers.get('X-Strip-Meta')
    const meta: StripMeta = metaHeader
      ? JSON.parse(metaHeader)
      : { timestamps: [], frameWidth: 200, frameHeight: 0, frameCount: 0 }

    const blob = await response.blob()
    return { url: URL.createObjectURL(blob), meta }
  },

  getSingleFrameUrl(video: string, timestamp: number, width?: number): string {
    const params = new URLSearchParams([
      ['video', video],
      ['timestamp', String(timestamp)],
    ])
    if (width != null) {
      params.set('width', String(width))
    }
    return `${API_BASE_URL}/api/frames/single?${params}`
  },

  async getSingleFrameBlob(video: string, timestamp: number, width?: number): Promise<Blob> {
    const url = this.getSingleFrameUrl(video, timestamp, width)
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`Failed to fetch frame: ${response.status}`)
    }
    return response.blob()
  },
}
