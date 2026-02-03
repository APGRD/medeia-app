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
 * eXist-db Configuration
 * Centralizes all eXist-db connection settings
 */

import axios from 'axios'

export const existDbConfig = {
  baseUrl: process.env.EXISTDB_BASE_URL || 'http://localhost:8088/exist/apps/medeia',
  restUrl: process.env.EXISTDB_REST_URL || 'http://localhost:8088/exist/rest',
  username: process.env.EXISTDB_USERNAME || 'admin',
  password: process.env.EXISTDB_PASSWORD || '',
  timeout: 30000 // 30 seconds
}

/**
 * Create an axios instance configured for eXist-db
 */
export function createExistDbClient() {
  const client = axios.create({
    baseURL: existDbConfig.baseUrl,
    timeout: existDbConfig.timeout,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    }
  })

  // Add authentication if credentials are provided
  if (existDbConfig.username && existDbConfig.password) {
    client.defaults.auth = {
      username: existDbConfig.username,
      password: existDbConfig.password
    }
  }

  // Request interceptor for logging
  client.interceptors.request.use(
    config => {
      if (process.env.LOG_LEVEL === 'debug') {
        console.log(`[eXist-db Request] ${config.method?.toUpperCase()} ${config.url}`)
      }
      return config
    },
    error => {
      console.error('[eXist-db Request Error]', error)
      return Promise.reject(error)
    }
  )

  // Response interceptor for error handling
  client.interceptors.response.use(
    response => response,
    error => {
      if (error.response) {
        console.error('[eXist-db Error]', {
          status: error.response.status,
          statusText: error.response.statusText,
          url: error.config?.url
        })
      } else if (error.request) {
        console.error('[eXist-db Connection Error] No response received')
      } else {
        console.error('[eXist-db Setup Error]', error.message)
      }
      return Promise.reject(error)
    }
  )

  return client
}

/**
 * Test connection to eXist-db
 */
export async function testConnection() {
  try {
    const client = createExistDbClient()
    await client.get('/')
    return { success: true, message: 'Connection successful' }
  } catch (error) {
    return {
      success: false,
      message: error.message,
      details: error.response?.data
    }
  }
}
