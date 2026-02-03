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
  <div class="result-card" @click="emit('select', props.segment)">
    <div class="result-card__thumb-wrapper">
      <img
        :src="thumbnailUrl"
        :alt="title"
        class="result-card__thumb"
        loading="lazy"
      />
      <BoundingBoxOverlay
        v-if="hasBBox"
        :imageDetails="segment"
        :featureExtractorId="featureExtractorId"
        @findSimilar="(v) => emit('findSimilar', v)"
      />
      <span v-if="timeRange" class="result-card__time-badge">
        {{ timeRange }}
      </span>
    </div>
    <div class="result-card__info">
      <div class="result-card__title-row">
        <span class="result-card__title" :title="title">{{ title }}</span>
        <button
          v-if="store.isHomePage"
          type="button"
          class="result-card__find-similar"
          title="Find similar"
          @click.stop="emit('findSimilar', segment)"
        >
          <i class="pi pi-search"></i>
        </button>
      </div>
      <div v-if="!store.isHomePage" class="result-card__meta">
        <span v-if="hasDistance" class="result-card__score">
          {{ (segment.distance * 100).toFixed(0) }}% match
        </span>
        <button
          type="button"
          class="result-card__find-similar"
          title="Find similar"
          @click.stop="emit('findSimilar', segment)"
        >
          <i class="pi pi-search"></i>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { ProcessedVideoSegment, ProcessedVectorInfo, ProcessedVideoInfo } from '@/types/wise'
import { isWithBBox, formatTimestamp } from '@/types/wise'
import { getThumbnailUrl } from '@/services/wiseApi'
import { useWiseSearchStore } from '@/stores/wiseSearch'
import BoundingBoxOverlay from './BoundingBoxOverlay.vue'

const props = defineProps<{
  segment: ProcessedVideoSegment
  featureExtractorId: string
}>()

const emit = defineEmits<{
  select: [segment: ProcessedVideoSegment]
  findSimilar: [vector: ProcessedVectorInfo]
}>()

const router = useRouter()
const store = useWiseSearchStore()

const thumbnailUrl = computed(() =>
  getThumbnailUrl(props.segment.media_id, props.segment.thumbnail_ts)
)

const title = computed(() =>
  props.segment.mediaInfo?.title || props.segment.mediaInfo?.filename || 'Untitled'
)

const hasBBox = computed(() => isWithBBox(props.segment))

const hasDistance = computed(() => typeof props.segment.distance === 'number')

const timeRange = computed(() => {
  if (props.segment.ts == null) {
    return ''
  }
  const start = formatTimestamp(props.segment.ts)
  const end = formatTimestamp(props.segment.te)
  return `${start} – ${end}`
})
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;

.result-card {
  background: v.$surface-raised;
  border: 1px solid v.$border-color;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;

  &:hover {
    border-color: v.$primary-color;
  }

  &__thumb-wrapper {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 9;
    background: #1a1f25;
    overflow: hidden;
  }

  &__thumb {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__time-badge {
    position: absolute;
    bottom: 6px;
    right: 6px;
    background: rgba(0, 0, 0, 0.75);
    color: #fff;
    font-size: 0.75rem;
    padding: 0.125rem 0.375rem;
    border-radius: 3px;
    font-family: monospace;
  }

  &__info {
    padding: 0.5rem 0.625rem;
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    margin-bottom: 0.25rem;
    min-width: 0;
  }

  &__title {
    font-size: 0.8rem;
    color: v.$text-color;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
    min-width: 0;
  }

  &__open-page {
    flex-shrink: 0;
    background: none;
    border: none;
    color: v.$text-muted;
    cursor: pointer;
    padding: 0.125rem;
    font-size: 0.7rem;
    transition: color 0.15s;

    &:hover {
      color: v.$primary-color;
    }
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__score {
    font-size: 0.75rem;
    color: v.$text-secondary;
  }

  &__find-similar {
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
}
</style>
