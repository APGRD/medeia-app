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
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  Query,
  ViewModality,
  ProjectInfo,
  ProcessedSearchResults,
  ProcessedVideoSegment,
  ProcessedVideoInfo,
  ProcessedImageVector,
  ProcessedVectorInfo,
} from '@/types/wise'
import { emptySearchResults } from '@/types/wise'
import * as wiseApi from '@/services/wiseApi'

export const useWiseSearchStore = defineStore('wiseSearch', () => {
  // ── state ────────────────────────────────────────────────────────

  const projectInfo = ref<ProjectInfo>({})
  const searchResults = ref<ProcessedSearchResults>(emptySearchResults())
  const queries = ref<Query[]>([])
  const searchText = ref('')
  const viewModality = ref<ViewModality>('Video')
  const featureExtractorId = ref('')
  const loading = ref(false)
  const error = ref<string | null>(null)
  const totalResults = ref(0)
  const searchLatency = ref(0)
  const isHomePage = ref(true)
  const featuredSeed = ref(Math.floor(Math.random() * 100))
  const selectedVideoInfo = ref<ProcessedVideoInfo | null>(null)

  // ── getters ──────────────────────────────────────────────────────

  const availableSearchTargets = computed(() => {
    const targets = projectInfo.value.search_targets
    if (!targets) {
      return []
    }
    const result: { label: string; modality: ViewModality; extractors: { id: string; label: string }[] }[] = []

    if (targets.video?.length) {
      result.push({
        label: 'Visual (Video)',
        modality: 'Video',
        extractors: targets.video.map(id => ({
          id,
          label: featureExtractorLabel(id),
        })),
      })
    }
    if (targets.audio?.length) {
      result.push({
        label: 'Audio',
        modality: 'VideoAudio',
        extractors: targets.audio.map(id => ({
          id,
          label: featureExtractorLabel(id),
        })),
      })
    }
    if (targets.image?.length) {
      result.push({
        label: 'Image',
        modality: 'Image',
        extractors: targets.image.map(id => ({
          id,
          label: featureExtractorLabel(id),
        })),
      })
    }
    return result
  })

  const currentResults = computed(() => {
    const r = searchResults.value
    if (viewModality.value === 'Video') {
      return r.Video
    }
    if (viewModality.value === 'VideoAudio') {
      return r.VideoAudio
    }
    return r.Image
  })

  // ── actions ──────────────────────────────────────────────────────

  async function fetchProjectInfo() {
    try {
      const info = await wiseApi.getInfo()
      projectInfo.value = info

      // Only set defaults if modality/extractor haven't been set externally
      const hasExistingConfig = featureExtractorId.value !== ''
      const targets = info.search_targets
      if (!hasExistingConfig && targets && Object.keys(targets).length > 0) {
        const firstType = Object.keys(targets)[0] as keyof typeof targets
        const firstExtractor = targets[firstType]?.[0] ?? ''
        const modalityMap: Record<string, ViewModality> = {
          image: 'Image',
          video: 'Video',
          audio: 'VideoAudio',
        }
        viewModality.value = modalityMap[firstType] ?? 'Video'
        featureExtractorId.value = firstExtractor
      }
    } catch (e: any) {
      error.value = `Failed to load project info: ${e.message}`
      console.error(e)
    }
  }

  async function fetchFeatured() {
    if (!featureExtractorId.value) {
      return
    }
    loading.value = true
    error.value = null
    try {
      const res = await wiseApi.getFeatured(
        viewModality.value,
        featureExtractorId.value,
        0,
        wiseApi.PAGE_SIZE,
        featuredSeed.value,
      )
      searchResults.value = res.processedSearchResults
      searchLatency.value = res.time
      totalResults.value = wiseApi.MAX_RESULTS
      isHomePage.value = true
    } catch (e: any) {
      error.value = `Failed to load featured videos: ${e.message}`
      console.error(e)
    } finally {
      loading.value = false
    }
  }

  async function performSearch(extraQueries?: Query[]) {
    let allQueries = extraQueries?.slice() ?? [...queries.value]
    const trimmed = searchText.value.trim()
    if (trimmed) {
      allQueries.push({
        id: crypto.randomUUID(),
        type: 'TEXT',
        value: trimmed,
      })
    }
    if (allQueries.length === 0) {
      return
    }
    if (allQueries.length > 5) {
      error.value = 'Maximum 5 queries allowed'
      return
    }

    loading.value = true
    error.value = null
    try {
      const res = await wiseApi.search(
        allQueries,
        viewModality.value,
        featureExtractorId.value,
        0,
        wiseApi.MAX_RESULTS,
      )
      searchResults.value = res.processedSearchResults
      searchLatency.value = res.time
      totalResults.value = wiseApi.MAX_RESULTS
      isHomePage.value = false
    } catch (e: any) {
      error.value = `Search failed: ${e.message}`
      console.error(e)
    } finally {
      loading.value = false
    }
  }

  function addQuery(query: Query) {
    if (queries.value.length >= 5) {
      return
    }
    queries.value.push(query)
  }

  function removeQuery(id: string) {
    queries.value = queries.value.filter(q => q.id !== id)
  }

  function clearQueries() {
    queries.value = []
    searchText.value = ''
  }

  function setViewModality(m: ViewModality) {
    viewModality.value = m
  }

  function setFeatureExtractor(id: string) {
    featureExtractorId.value = id
  }

  function setSelectedVideo(info: ProcessedVideoInfo) {
    selectedVideoInfo.value = info
  }

  async function findSimilar(vector: ProcessedVectorInfo) {
    const q: Query = {
      id: crypto.randomUUID(),
      type: 'INTERNAL_IMAGE',
      displayText: `Similar to ${vector.mediaInfo.title}`,
      value: vector,
    }
    queries.value = [q]
    searchText.value = ''
    await performSearch([q])
  }

  async function fillRelatedVectors(
    detail: ProcessedImageVector | ProcessedVideoSegment
  ): Promise<ProcessedImageVector | ProcessedVideoSegment> {
    const vectors = await wiseApi.getRelatedVectors(detail.vector_id, detail.media_id)
    detail.related_vectors = vectors.map(v => ({
      ...v,
      mediaType: detail.mediaType,
      mediaInfo: detail.mediaInfo,
    }))
    return detail
  }

  return {
    // state
    projectInfo,
    searchResults,
    queries,
    searchText,
    viewModality,
    featureExtractorId,
    loading,
    error,
    totalResults,
    searchLatency,
    isHomePage,
    selectedVideoInfo,
    // getters
    availableSearchTargets,
    currentResults,
    // actions
    fetchProjectInfo,
    fetchFeatured,
    performSearch,
    addQuery,
    removeQuery,
    clearQueries,
    setViewModality,
    setFeatureExtractor,
    findSimilar,
    fillRelatedVectors,
    setSelectedVideo,
  }
})

function featureExtractorLabel(id: string): string {
  const labels: Record<string, string> = {
    'mlfoundations/open_clip/ViT-L-16-SigLIP2-512/webli': 'Visual Similarity',
    'transformers/owlv2/google/owlv2-large-patch14-ensemble': 'Object Detection',
    'deepinsight/insightface/buffalo_l/_unknown': 'Face Detection',
    'microsoft/clap/2023/four-datasets': 'Audio Similarity',
  }
  return labels[id] ?? id.split('/').pop() ?? id
}
