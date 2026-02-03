<!--
  - APGRD MedEIA web application, for search, browsing and analysis of video recordings and their TEI transcriptions
  - Copyright (C) 2026 APGRD
  -
  - This program is free software: you can redistribute it and/or modify
  - it under the terms of the GNU General Public License as published by
  - the Free Software Foundation, either version 3 of the License, or
  - (at your option) any later version.
  -
  - This program is distributed in the hope that it will be useful,
  - but WITHOUT ANY WARRANTY; without even the implied warranty of
  - MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
  - GNU General Public License for more details.
  -
  - You should have received a copy of the GNU General Public License
  - along with this program.  If not, see <https://www.gnu.org/licenses/>.
  -
  -
  -->
<template>
  <div class="wise-results">
    <!-- Header bar: view mode tabs + result count -->
    <div class="wise-results__header">
      <div class="wise-results__tabs" v-if="isVideoModality">
        <button
          v-for="tab in viewTabs"
          :key="tab.value"
          type="button"
          class="wise-results__tab"
          :class="{ active: viewMode === tab.value }"
          @click="viewMode = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>
      <div class="wise-results__stats">
        <template v-if="displaySegments.length > 0">
          {{ store.isHomePage ? 'Showing ' + displaySegments.length + ' example results': displaySegments.length + ' results' }}
          <span v-if="store.searchLatency" class="wise-results__latency">
            ({{ store.searchLatency.toFixed(2) }}s)
          </span>
        </template>
      </div>
    </div>

    <!-- Results grid -->
    <div v-if="displaySegments.length > 0" class="wise-results__grid">
      <WiseResultCard
        v-for="segment in pagedSegments"
        :key="`${segment.media_id}-${segment.vector_id}-${segment.ts}`"
        :segment="segment"
        :featureExtractorId="store.featureExtractorId"
        @select="(s) => emit('select', s)"
        @findSimilar="(v) => store.findSimilar(v)"
      />
    </div>

    <!-- Videos grouped view -->
    <div v-if="viewMode === 'Videos' && isVideoModality" class="wise-results__videos">
      <div
        v-for="[mediaId, videoInfo] in videoEntries"
        :key="mediaId"
        class="wise-results__video-group"
      >
        <h3 class="wise-results__video-title">
          {{ videoInfo.title || videoInfo.filename }}
          <button
            type="button"
            class="wise-results__video-page-link"
            title="Open full video page"
            @click="openVideoPage(mediaId, videoInfo)"
          >
            <i class="pi pi-external-link"></i>
          </button>
        </h3>
        <div class="wise-results__grid">
          <WiseResultCard
            v-for="shot in videoInfo.shots"
            :key="`${shot.media_id}-${shot.vector_id}-${shot.ts}`"
            :segment="shot"
            :featureExtractorId="store.featureExtractorId"
            @select="(s) => emit('select', s)"
            @findSimilar="(v) => store.findSimilar(v)"
          />
        </div>
      </div>
    </div>

    <!-- Pagination -->
    <div v-if="totalPages > 1 && viewMode !== 'Videos'" class="wise-results__pagination">
      <button
        type="button"
        class="wise-btn"
        :disabled="currentPage === 1"
        @click="currentPage--"
      >
        <i class="pi pi-chevron-left"></i> Previous
      </button>
      <span class="wise-results__page-info">
        Page {{ currentPage }} of {{ totalPages }}
      </span>
      <button
        type="button"
        class="wise-btn"
        :disabled="currentPage === totalPages"
        @click="currentPage++"
      >
        Next <i class="pi pi-chevron-right"></i>
      </button>
    </div>

    <!-- Empty state -->
    <div v-if="!store.loading && displaySegments.length === 0 && videoEntries.length === 0 && !store.isHomePage" class="wise-results__empty">
      <i class="pi pi-search" style="font-size: 2rem; opacity: 0.3"></i>
      <p>No results found. Try a different query.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useWiseSearchStore } from '@/stores/wiseSearch'
import type { ProcessedVideoSegment, ProcessedVideoInfo } from '@/types/wise'
import WiseResultCard from './WiseResultCard.vue'

const PAGE_SIZE = 50

const store = useWiseSearchStore()
const router = useRouter()

const emit = defineEmits<{
  select: [segment: ProcessedVideoSegment]
}>()

type ViewMode = 'Frames' | 'Segments' | 'Videos'
const viewMode = ref<ViewMode>('Frames')
const currentPage = ref(1)

const viewTabs: { label: string; value: ViewMode }[] = [
  { label: 'Frames', value: 'Frames' },
  { label: 'Segments', value: 'Segments' },
  { label: 'Videos', value: 'Videos' },
]

const isVideoModality = computed(() =>
  store.viewModality === 'Video' || store.viewModality === 'VideoAudio'
)

const displaySegments = computed<ProcessedVideoSegment[]>(() => {
  const results = store.currentResults
  if (!results) {
    return []
  }

  if ('unmerged_windows' in results) {
    if (viewMode.value === 'Frames') {
      return results.unmerged_windows
    }
    if (viewMode.value === 'Segments') {
      return results.merged_windows
    }
    return []
  }

  if ('vectors' in results) {
    return results.vectors as unknown as ProcessedVideoSegment[]
  }

  return []
})

const videoEntries = computed<[string, ProcessedVideoInfo][]>(() => {
  const results = store.currentResults
  if (!results || !('mediaInfo' in results)) {
    return []
  }
  return [...(results.mediaInfo as Map<string, ProcessedVideoInfo>).entries()]
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(displaySegments.value.length / PAGE_SIZE))
)

const pagedSegments = computed(() => {
  if (viewMode.value === 'Videos') {
    return []
  }
  const start = (currentPage.value - 1) * PAGE_SIZE
  return displaySegments.value.slice(start, start + PAGE_SIZE)
})

function openVideoPage(mediaId: string, videoInfo: ProcessedVideoInfo) {
  store.setSelectedVideo(videoInfo)
  router.push({ name: 'RecordingDetail', params: { mediaId } })
}

watch([viewMode, () => store.searchResults], () => {
  currentPage.value = 1
})
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;

.wise-results {
  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1rem;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  &__tabs {
    display: flex;
    gap: 0;
    border: 1px solid v.$border-color;
    border-radius: 6px;
    overflow: hidden;
  }

  &__tab {
    padding: 0.375rem 1rem;
    background: transparent;
    color: v.$text-secondary;
    border: none;
    cursor: pointer;
    font-size: 0.85rem;
    transition: background 0.15s, color 0.15s;

    &:not(:last-child) {
      border-right: 1px solid v.$border-color;
    }

    &:hover {
      background: v.$surface-raised;
    }

    &.active {
      background: v.$primary-color;
      color: #fff;
    }
  }

  &__stats {
    font-size: 0.85rem;
    color: v.$text-secondary;
  }

  &__latency {
    color: v.$text-muted;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 1rem;
  }

  &__videos {
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  &__video-group {
    background: v.$surface-color;
    border: 1px solid v.$border-color;
    border-radius: 8px;
    padding: 1rem;
  }

  &__video-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1rem;
    color: v.$text-color;
    margin: 0 0 1rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid v.$border-color;
  }

  &__video-page-link {
    flex-shrink: 0;
    background: none;
    border: none;
    color: v.$text-muted;
    cursor: pointer;
    padding: 0.125rem;
    font-size: 0.8rem;
    transition: color 0.15s;

    &:hover {
      color: v.$primary-color;
    }
  }

  &__pagination {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    margin-top: 1.5rem;
  }

  &__page-info {
    font-size: 0.85rem;
    color: v.$text-secondary;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 3rem;
    color: v.$text-muted;
    text-align: center;

    p {
      margin-top: 1rem;
    }
  }
}
</style>
