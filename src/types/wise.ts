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
// Type definitions for the Wise multimodal search API, ported from the
// Wise React frontend to framework-agnostic TypeScript.

// ── Query types ──────────────────────────────────────────────────────

export type QueryType = 'TEXT' | 'IMAGE_URL' | 'AUDIO_URL' | 'IMAGE_FILE' | 'AUDIO_FILE' | 'INTERNAL_IMAGE' | 'METADATA'

export type Query = {
  id: string
  type: 'TEXT' | 'IMAGE_URL' | 'AUDIO_URL'
  displayText?: string
  value: string
  isNegative?: boolean
} | {
  id: string
  type: 'IMAGE_FILE' | 'AUDIO_FILE'
  displayText: string
  value: File
  isNegative?: boolean
} | {
  id: string
  type: 'INTERNAL_IMAGE'
  displayText: string
  value: ProcessedVectorInfo
  isNegative?: boolean
} | {
  id: string
  type: 'METADATA'
  displayText?: string
  value: string
  isNegative?: false
}

// ── Media / vector types from the backend ────────────────────────────

export type ASRSegment = {
  start: number
  end: number
  text: string
}

export type MediaInfo = {
  id: string
  filename: string
  width: number
  height: number
  media_type: string
  format: string
  duration: number
  title: string
  external_metadata: {
    asr_segments?: ASRSegment[]
    title?: string
  }
}

export type ImageInfo = MediaInfo

export type VideoInfo = MediaInfo & {
  timeline_hover_thumbnails: string
}

export type BBoxXYWH = {
  x: number
  y: number
  w: number
  h: number
}

export type VectorInfo = {
  vector_id: string
  media_id: string
  link: string
  thumbnail: string
  bbox?: BBoxXYWH
}

type ProcessedVectorMixin = {
  mediaType: 'IMAGE' | 'VIDEO'
  mediaInfo: MediaInfo
  related_vectors?: ProcessedVectorInfo[]
}

type VectorResultMixin = {
  distance: number
}

export type ProcessedVectorInfo = VectorInfo & ProcessedVectorMixin

export type VectorResult = VectorInfo & VectorResultMixin

export type ImageVector = VectorResult

export type VideoSegment = VectorResult & {
  ts: number
  te: number
  thumbnail_ts: number
}

// ── Raw search response from the backend ─────────────────────────────

export type VideoAudioResults = {
  total: number
  unmerged_windows: VideoSegment[]
  merged_windows: VideoSegment[]
  videos: Record<string, VideoInfo>
}

export type VideoResults = {
  total: number
  unmerged_windows: VideoSegment[]
  merged_windows: VideoSegment[]
  videos: Record<string, VideoInfo>
}

export type ImageResults = {
  total: number
  vectors: ImageVector[]
  images: Record<string, ImageInfo>
}

export type SearchResponse = {
  time: number
  video_audio_results?: VideoAudioResults
  video_results?: VideoResults
  image_results?: ImageResults
}

// ── Processed (enriched) types used by the frontend ──────────────────

export type ProcessedImageVector = ImageVector & ProcessedVectorMixin & {
  mediaType: 'IMAGE'
  mediaInfo: ProcessedImageInfo
}

export type ProcessedImageInfo = ImageInfo & {
  vectors: ProcessedImageVector[]
}

export type ProcessedVideoSegment = VideoSegment & ProcessedVectorMixin & {
  mediaType: 'VIDEO'
  mediaInfo: ProcessedVideoInfo
}

export type ProcessedVideoInfo = VideoInfo & {
  vectors: ProcessedVideoSegment[]
  shots: ProcessedVideoSegment[]
  asrSegments?: ASRSegment[]
}

export type ProcessedSearchResults = {
  Image: {
    vectors: ProcessedImageVector[]
    mediaInfo: Map<string, ProcessedImageInfo>
  }
  Video: {
    unmerged_windows: ProcessedVideoSegment[]
    merged_windows: ProcessedVideoSegment[]
    mediaInfo: Map<string, ProcessedVideoInfo>
  }
  VideoAudio: {
    unmerged_windows: ProcessedVideoSegment[]
    merged_windows: ProcessedVideoSegment[]
    mediaInfo: Map<string, ProcessedVideoInfo>
  }
}

export type ViewModality = keyof ProcessedSearchResults

export type ProcessedSearchResponse = {
  processedSearchResults: ProcessedSearchResults
  time: number
}

// ── Project info from /info endpoint ─────────────────────────────────

export interface ProjectInfo {
  project_name?: string
  models?: {
    image?: string[]
    video?: string[]
    audio?: string[]
  }
  search_targets?: {
    image?: string[]
    video?: string[]
    audio?: string[]
  }
  shot_based_filters?: {
    shot_scale?: {
      description: string
      options: number[]
    }
  } | null
  num_vectors?: number
  num_media_files?: number
  media_file_counts?: {
    image?: number
    video?: number
    audio?: number
  }
  total_duration?: number
  is_metadata_supported?: boolean
}

// ── Type guards ──────────────────────────────────────────────────────

export type ProcessedVectorInfoWithBBox = ProcessedVectorInfo & {
  bbox: NonNullable<ProcessedVectorInfo['bbox']>
}

export const isVideoSegment = (
  vector: ProcessedVectorInfo
): vector is ProcessedVideoSegment => {
  return vector.mediaType === 'VIDEO'
}

export const isWithBBox = (
  vector: ProcessedVectorInfo
): vector is ProcessedVectorInfoWithBBox => {
  return Boolean(vector.bbox)
}

export const isResult = (
  vector: ProcessedVectorInfo
): vector is ProcessedImageVector | ProcessedVideoSegment => {
  return 'distance' in vector
}

// ── Result processing ────────────────────────────────────────────────

function processVideos(
  videos: Record<string, VideoInfo>,
  shots: VideoSegment[]
): Map<string, ProcessedVideoInfo> {
  return new Map(
    Object.entries(videos)
      .map(([mediaId, videoInfo]) => {
        const { external_metadata } = videoInfo
        const asr_segments: ASRSegment[] = external_metadata.asr_segments?.slice() ?? []
        const title = videoInfo.title || external_metadata.title || videoInfo.filename
        return [
          mediaId,
          {
            ...videoInfo,
            shots: shots.filter(s => s.media_id === mediaId) as unknown as ProcessedVideoSegment[],
            vectors: [] as ProcessedVideoSegment[],
            title,
            asrSegments: asr_segments,
          },
        ] as [string, ProcessedVideoInfo]
      })
      .sort(([, a], [, b]) => {
        const dA = Math.max(...a.shots.map(s => s.distance))
        const dB = Math.max(...b.shots.map(s => s.distance))
        return dB - dA
      })
  )
}

function processSegments(
  segments: VideoSegment[],
  processedVideos: Map<string, ProcessedVideoInfo>
): ProcessedVideoSegment[] {
  return segments.map(seg => ({
    ...seg,
    mediaType: 'VIDEO' as const,
    mediaInfo: processedVideos.get(seg.media_id)!,
  }))
}

export function processSearchResults(
  results: SearchResponse,
  isFeaturedImages = false
): ProcessedSearchResponse {
  const processedSearchResults: ProcessedSearchResults = {
    Image: { vectors: [], mediaInfo: new Map() },
    Video: { unmerged_windows: [], merged_windows: [], mediaInfo: new Map() },
    VideoAudio: { unmerged_windows: [], merged_windows: [], mediaInfo: new Map() },
  }

  if (!(results.image_results || results.video_results || results.video_audio_results)) {
    return { processedSearchResults, time: results.time }
  }

  if (results.image_results) {
    processedSearchResults.Image.mediaInfo = new Map(
      Object.entries(results.image_results.images)
        .map(([mediaId, imageInfo]) => {
          imageInfo.title = imageInfo.title || imageInfo.external_metadata.title || imageInfo.filename
          return [
            mediaId,
            {
              ...imageInfo,
              vectors: results.image_results!.vectors.filter(v => v.media_id === mediaId),
            },
          ] as [string, ProcessedImageInfo]
        })
        .sort(([, a], [, b]) => {
          const dA = Math.max(...a.vectors.map(v => v.distance))
          const dB = Math.max(...b.vectors.map(v => v.distance))
          return dB - dA
        })
    )
    processedSearchResults.Image.vectors = results.image_results.vectors.map(vector => ({
      ...vector,
      mediaType: 'IMAGE' as const,
      mediaInfo: processedSearchResults.Image.mediaInfo.get(vector.media_id)!,
    }))
    for (const [mediaId, info] of processedSearchResults.Image.mediaInfo) {
      info.vectors = processedSearchResults.Image.vectors.filter(v => v.media_id === mediaId)
    }
  }

  if (results.video_results) {
    processedSearchResults.Video.mediaInfo = processVideos(
      results.video_results.videos,
      results.video_results.merged_windows
    )
    processedSearchResults.Video.unmerged_windows = processSegments(
      results.video_results.unmerged_windows,
      processedSearchResults.Video.mediaInfo
    )
    processedSearchResults.Video.merged_windows = processSegments(
      results.video_results.merged_windows,
      processedSearchResults.Video.mediaInfo
    )
    for (const [mediaId, video] of processedSearchResults.Video.mediaInfo) {
      video.vectors = processedSearchResults.Video.unmerged_windows.filter(s => s.media_id === mediaId)
      video.shots = processedSearchResults.Video.merged_windows.filter(s => s.media_id === mediaId)
    }
    if (isFeaturedImages) {
      processedSearchResults.VideoAudio = processedSearchResults.Video
    }
  }

  if (results.video_audio_results) {
    processedSearchResults.VideoAudio.mediaInfo = processVideos(
      results.video_audio_results.videos,
      results.video_audio_results.merged_windows
    )
    processedSearchResults.VideoAudio.unmerged_windows = processSegments(
      results.video_audio_results.unmerged_windows,
      processedSearchResults.VideoAudio.mediaInfo
    )
    processedSearchResults.VideoAudio.merged_windows = processSegments(
      results.video_audio_results.merged_windows,
      processedSearchResults.VideoAudio.mediaInfo
    )
    for (const [mediaId, video] of processedSearchResults.VideoAudio.mediaInfo) {
      video.vectors = processedSearchResults.VideoAudio.unmerged_windows.filter(s => s.media_id === mediaId)
      video.shots = processedSearchResults.VideoAudio.merged_windows.filter(s => s.media_id === mediaId)
    }
  }

  return { processedSearchResults, time: results.time }
}

// ── Helpers ──────────────────────────────────────────────────────────

export function emptySearchResults(): ProcessedSearchResults {
  return {
    Image: { vectors: [], mediaInfo: new Map() },
    Video: { unmerged_windows: [], merged_windows: [], mediaInfo: new Map() },
    VideoAudio: { unmerged_windows: [], merged_windows: [], mediaInfo: new Map() },
  }
}

export const VIEW_MODALITY_TO_SEARCH_IN: Record<ViewModality, string> = {
  Image: 'image',
  Video: 'video',
  VideoAudio: 'av',
}

export function formatTimestamp(seconds: number): string {
  if (!seconds || isNaN(seconds)) {
    return '0:00'
  }
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Build the query parameters and FormData body for the /search endpoint
 * as documented in the OpenAPI spec. Text and internal-image queries go
 * as repeated query-string parameters; file uploads go in multipart form
 * data fields.
 */
export function buildSearchRequest(queries: Query[]): {
  queryParams: [string, string][]
  formData: FormData | undefined
} {
  const queryParams: [string, string][] = []
  const formData = new FormData()
  let hasFiles = false

  for (const q of queries) {
    if (q.type === 'TEXT') {
      const paramName = q.isNegative ? 'negative_text_queries' : 'text_queries'
      queryParams.push([paramName, q.value as string])
    } else if (q.type === 'INTERNAL_IMAGE') {
      const paramName = q.isNegative ? 'negative_internal_image_queries' : 'internal_image_queries'
      queryParams.push([paramName, `${q.value.media_id}/${q.value.vector_id}`])
    } else if (q.type === 'IMAGE_FILE') {
      const fieldName = q.isNegative ? 'negative_image_file_queries' : 'image_file_queries'
      formData.append(fieldName, q.value as File)
      hasFiles = true
    } else if (q.type === 'AUDIO_FILE') {
      const fieldName = q.isNegative ? 'negative_audio_file_queries' : 'audio_file_queries'
      formData.append(fieldName, q.value as File)
      hasFiles = true
    } else if (q.type === 'IMAGE_URL') {
      const fieldName = q.isNegative ? 'negative_image_url_queries' : 'image_url_queries'
      formData.append(fieldName, q.value as string)
      hasFiles = true
    } else if (q.type === 'AUDIO_URL') {
      const fieldName = q.isNegative ? 'negative_audio_url_queries' : 'audio_url_queries'
      formData.append(fieldName, q.value as string)
      hasFiles = true
    }
    // METADATA queries are handled separately as metadata_filter params
  }

  return { queryParams, formData: hasFiles ? formData : undefined }
}

/** Human-friendly labels for feature extractor IDs */
export const FEATURE_EXTRACTOR_LABELS: Record<string, string> = {
  'mlfoundations/open_clip/ViT-L-16-SigLIP2-512/webli': 'Visual Similarity',
  'transformers/owlv2/google/owlv2-large-patch14-ensemble': 'Object Detection',
  'deepinsight/insightface/buffalo_l/_unknown': 'Face Detection',
  'microsoft/clap/2023/four-datasets': 'Audio Similarity',
}
