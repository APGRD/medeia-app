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
import { recordingsService } from '../services/api'

export const useRecordingsStore = defineStore('recordings', () => {
  const recordings = ref<any[]>([])
  const loading = ref<boolean>(false)
  const error = ref<string | null>(null)
  const currentRecording = ref<any | null>(null)

  const recordingCount = computed(() => recordings.value.length)

  async function fetchRecordings() {
    loading.value = true
    error.value = null
    try {
      const response = await recordingsService.getAll()
      recordings.value = response.recordings || []
    } catch (e: any) {
      error.value = e.message
      console.error('Error fetching recordings:', e)
    } finally {
      loading.value = false
    }
  }

  async function fetchRecordingById(id: string) {
    loading.value = true
    error.value = null
    try {
      currentRecording.value = await recordingsService.getById(id)
    } catch (e: any) {
      error.value = e.message
      console.error('Error fetching recording:', e)
    } finally {
      loading.value = false
    }
  }

  function clearCurrentRecording() {
    currentRecording.value = null
  }

  return {
    recordings,
    loading,
    error,
    currentRecording,
    recordingCount,
    fetchRecordings,
    fetchRecordingById,
    clearCurrentRecording
  }
})
