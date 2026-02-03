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
import { transcriptionsService } from '../services/api'

export const useTranscriptionsStore = defineStore('transcriptions', () => {
  const transcriptions = ref<any[]>([])
  const loading = ref<boolean>(false)
  const error = ref<string | null>(null)
  const currentTranscription = ref<any | null>(null)
  const transcriptionCache = ref<Record<string, any>>({})

  const transcriptionCount = computed(() => transcriptions.value.length)

  async function fetchTranscriptions() {
    loading.value = true
    error.value = null
    try {
      const response = await transcriptionsService.getAll()
      transcriptions.value = response.transcriptions || []
    } catch (e: any) {
      error.value = e.message
      console.error('Error fetching transcriptions:', e)
    } finally {
      loading.value = false
    }
  }

  async function fetchTranscriptionById(id: string) {
    loading.value = true
    error.value = null
    try {
      currentTranscription.value = await transcriptionsService.getById(id)
    } catch (e: any) {
      error.value = e.message
      console.error('Error fetching transcription:', e)
    } finally {
      loading.value = false
    }
  }

  async function fetchTranscriptionByRecordingId(recordingId: string) {
    loading.value = true
    error.value = null
    try {
      currentTranscription.value = await transcriptionsService.getByRecordingId(recordingId)
    } catch (e: any) {
      error.value = e.message
      console.error('Error fetching transcription:', e)
    } finally {
      loading.value = false
    }
  }

  async function fetchAndCacheTranscription(id: string): Promise<any> {
    if (transcriptionCache.value[id]) {
      return transcriptionCache.value[id]
    }
    const data = await transcriptionsService.getById(id)
    transcriptionCache.value[id] = data
    return data
  }

  async function fetchAllFullTranscriptions(): Promise<void> {
    await Promise.allSettled(
      transcriptions.value.map(t => fetchAndCacheTranscription(t.id))
    )
  }

  function clearCurrentTranscription() {
    currentTranscription.value = null
  }

  return {
    transcriptions,
    loading,
    error,
    currentTranscription,
    transcriptionCache,
    transcriptionCount,
    fetchTranscriptions,
    fetchTranscriptionById,
    fetchTranscriptionByRecordingId,
    fetchAndCacheTranscription,
    fetchAllFullTranscriptions,
    clearCurrentTranscription
  }
})
