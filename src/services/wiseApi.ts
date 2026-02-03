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
 * Wise API Service Layer
 *
 * All requests go through the Vite dev-server proxy at /wise-api which
 * forwards to configured WISE instance with embedded auth.
 */

import type {
  ProjectInfo,
  SearchResponse,
  VectorInfo,
  Query,
  ViewModality,
} from '@/types/wise'
import {
  VIEW_MODALITY_TO_SEARCH_IN,
  buildSearchRequest,
  processSearchResults,
  type ProcessedSearchResponse,
} from '@/types/wise'

const BASE = '/wise-api'
const FETCH_TIMEOUT = 30_000
const PAGE_SIZE = 50
const MAX_RESULTS = 1000

// ── helpers ──────────────────────────────────────────────────────────

function fetchWithTimeout(
  url: string,
  ms: number,
  init: RequestInit = {}
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort('Request timed out'), ms)
  return fetch(url, { ...init, signal: controller.signal })
    .catch(err => {
      if (controller.signal.aborted) {
        throw new Error('Request timed out')
      }
      throw err
    })
    .finally(() => clearTimeout(timer))
}

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithTimeout(url, FETCH_TIMEOUT, init)
  if (!res.ok) {
    const ct = res.headers.get('content-type')
    let msg: string
    if (ct?.includes('application/json')) {
      const body = await res.json()
      msg = body?.detail?.message ?? JSON.stringify(body)
    } else {
      msg = await res.text()
    }
    throw new Error(`${res.status} ${res.statusText}: ${msg}`)
  }
  return res.json()
}

// ── public API ───────────────────────────────────────────────────────

export async function getInfo(): Promise<ProjectInfo> {
  return jsonFetch<ProjectInfo>(`${BASE}/info`)
}

export async function search(
  queries: Query[],
  viewModality: ViewModality,
  featureExtractorId: string,
  start = 0,
  end = PAGE_SIZE,
): Promise<ProcessedSearchResponse> {
  const metadataQueries = queries.filter(q => q.type === 'METADATA')
  const otherQueries = queries.filter(q => q.type !== 'METADATA')
  const { queryParams: searchParams, formData } = buildSearchRequest(otherQueries)

  const params = new URLSearchParams([
    ['search_in', VIEW_MODALITY_TO_SEARCH_IN[viewModality]],
    ['feature_extractor_id', featureExtractorId],
    ['start', String(start)],
    ['end', String(Math.min(MAX_RESULTS, end))],
    ...searchParams,
    ...metadataQueries.map(q => ['metadata_filter', q.value as string]),
  ])

  const res = await fetchWithTimeout(
    `${BASE}/search?${params}`,
    FETCH_TIMEOUT,
    { method: 'POST', body: formData }
  )

  if (!res.ok) {
    const ct = res.headers.get('content-type')
    let msg: string
    if (ct?.includes('application/json')) {
      const body = await res.json()
      msg = body?.detail?.message ?? JSON.stringify(body)
    } else {
      msg = await res.text()
    }
    throw new Error(`${res.status} ${res.statusText}: ${msg}`)
  }

  const raw: SearchResponse = await res.json()
  return processSearchResults(raw)
}

export async function getFeatured(
  viewModality: ViewModality,
  featureExtractorId: string,
  start = 0,
  end = PAGE_SIZE,
  randomSeed = Math.floor(Math.random() * 100),
): Promise<ProcessedSearchResponse> {
  const params = new URLSearchParams([
    ['featured_in', VIEW_MODALITY_TO_SEARCH_IN[viewModality]],
    ['feature_extractor_id', featureExtractorId],
    ['start', String(start)],
    ['end', String(Math.min(MAX_RESULTS, end))],
    ['random_seed', String(randomSeed)],
  ])

  const raw = await jsonFetch<SearchResponse>(`${BASE}/featured?${params}`)
  return processSearchResults(raw, true)
}

export async function getRelatedVectors(vectorId: string, mediaId: string): Promise<VectorInfo[]> {
  const params = new URLSearchParams([['media_id', mediaId]])
  return jsonFetch<VectorInfo[]>(`${BASE}/related-vectors/${vectorId}?${params}`)
}

// URL builders (no fetch, just construct the proxied URL)

export function getThumbnailUrl(mediaId: string | number, timestamp: number, highRes = false): string {
  const params = new URLSearchParams([
    ['media_id', String(mediaId)],
    ['timestamp', String(timestamp)],
    ...(highRes ? [['high_res', 'true'] as [string, string]] : []),
  ])
  return `${BASE}/thumbnail?${params}`
}

export function getMediaUrl(mediaId: string | number): string {
  return `${BASE}/media/${mediaId}`
}

export function getStoryboardUrl(mediaId: string | number): string {
  return `${BASE}/storyboard/${mediaId}.vtt`
}

export { PAGE_SIZE, MAX_RESULTS }
