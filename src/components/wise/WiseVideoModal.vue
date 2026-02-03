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
  <Teleport to="body">
    <div v-if="segment" class="wise-modal-backdrop" @click.self="close">
      <div class="wise-modal">
        <!-- Header -->
        <div class="wise-modal__header">
          <div class="wise-modal__title-row">
            <h2 class="wise-modal__title">{{ title }}</h2>
            <button
              type="button"
              class="wise-modal__page-link"
              title="Open recording page"
              @click="openVideoPage"
            >
              <i class="pi pi-external-link"></i>
            </button>
          </div>
          <button type="button" class="wise-modal__close" @click="close">
            <i class="pi pi-times"></i>
          </button>
        </div>

        <!-- Body -->
        <div class="wise-modal__body">
          <!-- Video player -->
          <div class="wise-modal__player-wrapper">
            <media-player
              ref="playerEl"
              :src="videoSrc"
              view-type="video"
              playsinline
              preload="metadata"
              :clip-end-time="videoDuration"
              class="wise-modal__player"
              @loaded-metadata="onLoadedMetadata"
              @play="overlayVisible = false"
              @seeked="onSeeked"
            >
              <media-provider></media-provider>
              <media-video-layout
                :thumbnails="storyboardUrl"
              ></media-video-layout>
            </media-player>
            <BoundingBoxOverlay
              v-if="overlayVisible && hasBBox"
              :imageDetails="segment"
              :isModalView="true"
              :featureExtractorId="featureExtractorId"
              @findSimilar="handleFindSimilar"
            />
          </div>

          <!-- Occurrences in this video (only when there's an active search) -->
          <div v-if="shots.length > 0 && !store.isHomePage" class="wise-modal__occurrences">
            <h3>{{ shots.length }} match{{ shots.length !== 1 ? 'es' : '' }} in this video</h3>
            <div class="wise-modal__occ-list">
              <div
                v-for="shot in shots"
                :key="`${shot.vector_id}-${shot.ts}`"
                class="wise-modal__occ-item"
                :class="{ active: shot.vector_id === segment.vector_id && shot.ts === segment.ts }"
                @click="jumpToShot(shot)"
              >
                <img
                  :src="occThumbnail(shot)"
                  class="wise-modal__occ-thumb"
                  loading="lazy"
                />
                <span class="wise-modal__occ-time">{{ formatTs(shot.ts) }} – {{ formatTs(shot.te) }}</span>
              </div>
            </div>
          </div>

          <!-- Metadata -->
          <div class="wise-modal__meta">
            <dl>
              <dt>Filename</dt>
              <dd>{{ segment.mediaInfo?.filename }}</dd>
              <dt>Duration</dt>
              <dd>{{ formatTs(segment.mediaInfo?.duration ?? 0) }}</dd>
              <template v-if="segment.distance != null && !store.isHomePage">
                <dt>Similarity</dt>
                <dd>{{ (segment.distance * 100).toFixed(1) }}%</dd>
              </template>
            </dl>
          </div>

          <!-- ASR Transcript -->
          <div v-if="asrSegments.length > 0" class="wise-modal__transcript">
            <h3>Transcript</h3>
            <ul class="wise-modal__transcript-list">
              <li
                v-for="(seg, i) in asrSegments"
                :key="i"
                class="wise-modal__transcript-item"
                @click="seekTo(seg.start)"
              >
                <span class="wise-modal__transcript-ts">{{ formatTs(seg.start) }}</span>
                <span>{{ seg.text }}</span>
              </li>
            </ul>
          </div>
        </div>

        <!-- Footer -->
        <div class="wise-modal__footer">
          <button type="button" class="wise-btn" @click="close">Close</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import type { ProcessedVideoSegment, ProcessedVectorInfo, ProcessedVideoInfo, ASRSegment } from '@/types/wise'
import { isWithBBox, formatTimestamp } from '@/types/wise'
import { getMediaUrl, getThumbnailUrl, getStoryboardUrl } from '@/services/wiseApi'
import { useWiseSearchStore } from '@/stores/wiseSearch'
import BoundingBoxOverlay from './BoundingBoxOverlay.vue'

import 'vidstack/player/styles/default/theme.css'
import 'vidstack/player/styles/default/layouts/video.css'
import 'vidstack/player'
import 'vidstack/player/layouts'
import 'vidstack/player/ui'
import type { MediaPlayerElement } from 'vidstack/elements'

const props = defineProps<{
  segment: ProcessedVideoSegment | null
  featureExtractorId: string
}>()

const emit = defineEmits<{
  close: []
  findSimilar: [vector: ProcessedVectorInfo]
}>()

const router = useRouter()
const store = useWiseSearchStore()

const playerEl = ref<MediaPlayerElement | null>(null)
const overlayVisible = ref(false)

const title = computed(() =>
  props.segment?.mediaInfo?.title || props.segment?.mediaInfo?.filename || 'Video'
)

const videoSrc = computed(() => {
  if (!props.segment) {
    return ''
  }
  return getMediaUrl(props.segment.media_id)
})

const videoDuration = computed(() => props.segment?.mediaInfo?.duration ?? undefined)

const storyboardUrl = computed(() => {
  if (!props.segment) {
    return ''
  }
  return getStoryboardUrl(props.segment.media_id)
})

const hasBBox = computed(() => props.segment ? isWithBBox(props.segment) : false)

const shots = computed<ProcessedVideoSegment[]>(() => {
  if (!props.segment?.mediaInfo) {
    return []
  }
  const info = props.segment.mediaInfo as any
  return (info.shots ?? []) as ProcessedVideoSegment[]
})

const asrSegments = computed<ASRSegment[]>(() => {
  if (!props.segment?.mediaInfo) {
    return []
  }
  const info = props.segment.mediaInfo as any
  return info.asrSegments ?? []
})

function formatTs(seconds: number) {
  return formatTimestamp(seconds)
}

function occThumbnail(shot: ProcessedVideoSegment) {
  return getThumbnailUrl(shot.media_id, shot.thumbnail_ts)
}

function onLoadedMetadata() {
  if (props.segment && playerEl.value) {
    playerEl.value.currentTime = props.segment.thumbnail_ts ?? props.segment.ts ?? 0
    overlayVisible.value = hasBBox.value
  }
}

function onSeeked() {
  if (!playerEl.value || !props.segment) {
    return
  }
  const atMatchTs = Math.abs(playerEl.value.currentTime - (props.segment.thumbnail_ts ?? props.segment.ts)) < 0.5
  overlayVisible.value = hasBBox.value && atMatchTs
}

function jumpToShot(shot: ProcessedVideoSegment) {
  if (playerEl.value) {
    playerEl.value.currentTime = shot.ts
    overlayVisible.value = isWithBBox(shot)
  }
}

function seekTo(time: number) {
  if (playerEl.value) {
    playerEl.value.currentTime = time
  }
}

function handleFindSimilar(vector: ProcessedVectorInfo) {
  emit('findSimilar', vector)
  emit('close')
}

function openVideoPage() {
  if (!props.segment) {
    return
  }
  if (props.segment.mediaInfo) {
    store.setSelectedVideo(props.segment.mediaInfo as ProcessedVideoInfo)
  }
  emit('close')
  router.push({
    name: 'RecordingDetail',
    params: { mediaId: props.segment.media_id },
  })
}

function close() {
  emit('close')
}

function addTextTracks() {
  const player = playerEl.value
  if (!player || !props.segment) {
    return
  }

  player.textTracks.clear()

  if (!store.isHomePage && shots.value.length > 0) {
    const sortedShots = [...shots.value].sort((a, b) => a.ts - b.ts)
    const chapterCues = sortedShots.map(shot => ({
      startTime: shot.ts + (shot.ts === 0 ? 0.1 : 0),
      endTime: shot.te,
      text: 'Match found',
    }))

    player.textTracks.add({
      content: JSON.stringify({ cues: chapterCues }),
      kind: 'chapters',
      language: 'en-US',
      default: true,
      type: 'json',
    })
  }

  if (asrSegments.value.length > 0) {
    const captionCues = asrSegments.value.map(seg => ({
      startTime: seg.start,
      endTime: seg.end,
      text: seg.text,
    }))

    player.textTracks.add({
      content: JSON.stringify({ cues: captionCues }),
      label: 'English',
      kind: 'captions',
      language: 'en-US',
      default: true,
      type: 'json',
    })
  }
}

watch(() => props.segment, (seg) => {
  if (seg) {
    overlayVisible.value = isWithBBox(seg)
    nextTick(() => {
      document.body.style.overflow = 'hidden'
      addTextTracks()
    })
  } else {
    document.body.style.overflow = ''
  }
})
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;

.wise-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}

.wise-modal {
  background: v.$surface-color;
  border: 1px solid v.$border-color;
  border-radius: 12px;
  width: 90vw;
  max-width: 1100px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid v.$border-color;
    flex-shrink: 0;
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    flex: 1;
  }

  &__title {
    font-size: 1.1rem;
    color: v.$text-color;
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__page-link {
    flex-shrink: 0;
    background: none;
    border: none;
    color: v.$text-muted;
    cursor: pointer;
    padding: 0.25rem;
    font-size: 0.9rem;
    transition: color 0.15s;

    &:hover {
      color: v.$primary-color;
    }
  }

  &__close {
    background: none;
    border: none;
    color: v.$text-secondary;
    cursor: pointer;
    font-size: 1.1rem;
    padding: 0.25rem;

    &:hover {
      color: v.$text-color;
    }
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 1.25rem;
  }

  &__player-wrapper {
    position: relative;
    width: 100%;
    background: #000;
    border-radius: 8px;
    overflow: hidden;
    margin-bottom: 1.25rem;
  }

  &__player {
    width: 100%;
    display: block;

    --video-brand: #{v.$primary-color};
    --video-focus-ring-color: #{v.$primary-color};
    --video-border-radius: 0;
  }

  &__occurrences {
    margin-bottom: 1.25rem;

    h3 {
      font-size: 0.9rem;
      color: v.$text-secondary;
      margin: 0 0 0.75rem;
    }
  }

  &__occ-list {
    display: flex;
    gap: 0.5rem;
    overflow-x: auto;
    padding-bottom: 0.5rem;
  }

  &__occ-item {
    flex-shrink: 0;
    width: 140px;
    cursor: pointer;
    border: 2px solid transparent;
    border-radius: 6px;
    overflow: hidden;
    transition: border-color 0.15s;

    &:hover {
      border-color: v.$primary-color;
    }

    &.active {
      border-color: v.$primary-color;
    }
  }

  &__occ-thumb {
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    display: block;
  }

  &__occ-time {
    display: block;
    padding: 0.25rem 0.375rem;
    font-size: 0.7rem;
    font-family: monospace;
    color: v.$text-secondary;
    background: v.$surface-raised;
  }

  &__meta {
    margin-bottom: 1.25rem;

    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.25rem 1rem;
      margin: 0;
    }

    dt {
      font-size: 0.85rem;
      color: v.$text-muted;
    }

    dd {
      font-size: 0.85rem;
      color: v.$text-color;
      margin: 0;
    }
  }

  &__transcript {
    h3 {
      font-size: 0.9rem;
      color: v.$text-secondary;
      margin: 0 0 0.75rem;
    }
  }

  &__transcript-list {
    list-style: none;
    padding: 0;
    margin: 0;
    max-height: 200px;
    overflow-y: auto;
    border: 1px solid v.$border-color;
    border-radius: 6px;
  }

  &__transcript-item {
    padding: 0.375rem 0.75rem;
    font-size: 0.85rem;
    color: v.$text-color;
    cursor: pointer;
    transition: background 0.1s;

    &:hover {
      background: v.$surface-raised;
    }

    &:not(:last-child) {
      border-bottom: 1px solid v.$border-color;
    }
  }

  &__transcript-ts {
    font-family: monospace;
    color: v.$text-muted;
    margin-right: 0.75rem;
    font-size: 0.8rem;
  }

  &__footer {
    display: flex;
    justify-content: flex-end;
    padding: 0.75rem 1.25rem;
    border-top: 1px solid v.$border-color;
    flex-shrink: 0;
  }
}
</style>

<style lang="scss">
@use '@/styles/variables' as v;

.wise-modal__player {
  .vds-slider-chapters {
    > .vds-slider-chapter {
      margin-right: 0;
      &, & > .vds-slider-track {
        border-radius: 0;
      }
    }

    > .vds-slider-chapter:nth-of-type(odd):hover {
      transform: unset;
    }

    > .vds-slider-chapter:nth-of-type(even) {
      &::before, &::after {
        content: '';
        position: absolute;
        width: 4px;
        height: 18px;
        z-index: 10;
      }
      &::before {
        left: 0;
        border-left: 3px solid white;
      }
      &::after {
        right: 0;
      }

      &:hover {
        &::before, &::after {
          height: 10px;
          border-top: 1px solid white;
          border-bottom: 1px solid white;
        }
        &::after {
          border-right: 3px solid white;
        }
      }
    }
  }
}
</style>
