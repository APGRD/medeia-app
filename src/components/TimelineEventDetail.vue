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
  <aside class="tl-preview" :style="stickyStyle">

    <div v-if="mediaUrl" class="tl-video-section">
      <media-player
        ref="playerEl"
        :src="'/media/videos/' + mediaUrl"
        view-type="video"
        playsinline
        preload="auto"
        :clip-start-time="clipStart"
        :clip-end-time="clipEnd"
        class="tl-vidstack-player"
        @time-update="onTimeUpdate"
        @play="onPlay"
        @pause="onPaused"
        @ended="onPaused"
        @can-play="onCanPlay"
        @loaded-data="onLoadedData"
      >
        <media-provider></media-provider>
        <media-video-layout></media-video-layout>
      </media-player>

      <button
        class="app-btn tl-visual-search-btn"
        @click="openSearchModal"
      >
        <i class="pi pi-search"></i>
        Visual Search
      </button>
    </div>
    <p v-else class="tl-video-empty">No video available</p>

    <h3 class="tl-preview__title">Event Details</h3>

    <template v-if="event">
      <div class="pv-field">
        <span class="pv-label">Type</span>
        <span class="pv-value">
          <span
            class="pv-swatch"
            :style="{ backgroundColor: event.color }"
          ></span>
          {{ event.typeLabel }}
        </span>
      </div>
      <div class="pv-field">
        <span class="pv-label">Time</span>
        <span class="pv-value">
          {{ formatTime(event.startTime) }} &ndash;
          {{ formatTime(event.endTime) }}
        </span>
      </div>
      <div class="pv-field">
        <span class="pv-label">Duration</span>
        <span class="pv-value">{{ formatDuration(event.duration) }}</span>
      </div>

      <button
        v-if="eventsScope === 'all'"
        class="pv-show-btn"
        @click="$emit('scroll-to-event')"
        title="Show in timeline"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
        Show in timeline
      </button>

      <div
        v-for="field in eventFields"
        :key="field.label"
        class="pv-field"
      >
        <span class="pv-label">{{ field.label }}</span>
        <span class="pv-value" :class="{ 'pv-value--text': field.isText }">
          {{ field.value }}
        </span>
      </div>
    </template>

    <p v-else class="tl-preview__empty">
    - No event selected -
    </p>

    <TimelineSearchModal
      v-if="mediaUrl"
      :open="searchModalOpen"
      :media-url="mediaUrl"
      :transcription-title="transcriptionTitle"
      :clip-start="clipStart"
      :clip-end="clipEnd"
      :initial-time="searchModalInitialTime"
      @close="searchModalOpen = false"
    />
  </aside>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { formatTime, formatDuration, formatFieldLabel, formatFieldValue } from '../utils/time'
import TimelineSearchModal from './TimelineSearchModal.vue'
import type { TimelineEvent } from '../types/timeline'

import 'vidstack/player/styles/default/theme.css'
import 'vidstack/player/styles/default/layouts/video.css'
import 'vidstack/player'
import 'vidstack/player/layouts'
import 'vidstack/player/ui'
import type { MediaPlayerElement } from 'vidstack/elements'

const props = defineProps<{
  event: TimelineEvent | null
  mediaUrl: string | undefined
  transcriptionTitle: string | undefined
  eventsScope: 'all' | 'selected'
  stickyStyle: Record<string, string>
}>()

const emit = defineEmits<{
  'timeupdate': [time: number]
  'play': []
  'pause': []
  'scroll-to-event': []
}>()

const playerEl = ref<MediaPlayerElement | null>(null)
const isPlaying = ref(false)
const searchModalOpen = ref(false)
const searchModalInitialTime = ref(0)

const clipStart = computed(() => props.event?.startTime ?? undefined)
const clipEnd = computed(() => props.event?.endTime ?? undefined)

const needsSeekToStart = ref(false)

watch(() => props.event, async (newEvent) => {
  if (!newEvent) {
    needsSeekToStart.value = false
    return
  }
  needsSeekToStart.value = true
  if (!playerEl.value) {
    return
  }

  const video = playerEl.value.querySelector('video') as HTMLVideoElement | null
  await nextTick()

  if (video && video.readyState >= 1) {
    video.currentTime = newEvent.startTime
    needsSeekToStart.value = false
  }
})

const DATA_KEYS_HIDDEN = new Set(['synch', 'start', 'end', 'who'])

const eventFields = computed(() => {
  if (!props.event) {
    return []
  }
  const fields: Array<{ label: string; value: string; isText: boolean }> = []
  for (const [key, val] of Object.entries(props.event.data)) {
    if (DATA_KEYS_HIDDEN.has(key)) {
      continue
    }
    const formatted = formatFieldValue(val)
    if (formatted === null) {
      continue
    }
    fields.push({
      label: formatFieldLabel(key),
      value: formatted,
      isText: key === 'text',
    })
  }
  return fields
})

function onLoadedData() {
  if (!needsSeekToStart.value) {
    return
  }
  const player = playerEl.value
  if (!player) {
    return
  }
  const video = player.querySelector('video') as HTMLVideoElement | null
  if (video) {
    needsSeekToStart.value = false
    video.currentTime = clipStart.value ?? 0
  }
}

function onCanPlay() {
  if (!needsSeekToStart.value) {
    return
  }
  const player = playerEl.value
  if (!player) {
    return
  }
  const video = player.querySelector('video') as HTMLVideoElement | null
  if (video) {
    needsSeekToStart.value = false
    video.currentTime = clipStart.value ?? 0
  }
}

function onTimeUpdate() {
  const player = playerEl.value
  if (!player) {
    return
  }
  const absoluteTime = (clipStart.value ?? 0) + player.currentTime
  emit('timeupdate', absoluteTime)
}

function onPlay() {
  isPlaying.value = true
  emit('play')
}

function onPaused() {
  isPlaying.value = false
  emit('pause')
}

function togglePlayPause() {
  const player = playerEl.value
  if (!player) {
    return
  }
  if (isPlaying.value) {
    player.pause()
  } else {
    player.play()
  }
}

function openSearchModal() {
  const currentTime = playerEl.value?.currentTime ?? 0
  searchModalInitialTime.value = (clipStart.value ?? 0) + currentTime
  playerEl.value?.pause()
  searchModalOpen.value = true
}

/** Seek video to absolute time (seconds). Called by parent when user clicks timeline axis. */
function seekToTime(absoluteTime: number) {
  const player = playerEl.value
  if (!player) {
    return
  }
  const video = player.querySelector('video') as HTMLVideoElement | null
  if (!video) {
    return
  }
  const start = clipStart.value ?? 0
  const end = clipEnd.value
  if (end !== undefined) {
    const clamped = Math.max(start, Math.min(end, absoluteTime))
    video.currentTime = clamped - start
  } else {
    video.currentTime = Math.max(0, absoluteTime)
  }
  emit('timeupdate', (clipStart.value ?? 0) + video.currentTime)
}

defineExpose({ seekToTime, togglePlayPause, isPlaying })
</script>

<style scoped lang="scss">
@use '../styles/variables' as v;

.tl-video-section {
  margin-bottom: 0.75rem;
}

.tl-vidstack-player {
  width: 100%;
  display: block;
  border-radius: 4px;
  overflow: hidden;

  --video-brand: #{v.$primary-color};
  --video-focus-ring-color: #{v.$primary-color};
  --video-border-radius: 4px;
}

.tl-visual-search-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  width: 100%;
  margin-top: 0.4rem;
  padding: 0.4rem 0.6rem;
  font-size: 0.85rem;

  i {
    font-size: 0.85rem;
  }
}

.tl-video-empty {
  color: #6b7785;
  font-size: 0.85rem;
  font-style: italic;
  text-align: center;
  padding: 2rem 1rem;
  border: 1px dashed v.$border-color;
  border-radius: 4px;
}

.tl-preview__title {
  margin-bottom: 1rem;
  color: v.$secondary-color;
  font-size: 1rem;
  border-bottom: 2px solid v.$secondary-color;
  padding-bottom: 0.4rem;
}

.tl-preview__empty {
  color: #6b7785;
  font-size: 0.9rem;
  font-style: italic;
}

.pv-field {
  margin-bottom: 0.6rem;
}

.pv-label {
  display: block;
  font-size: 0.75rem;
  font-weight: 600;
  color: #6b7785;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin-bottom: 0;
}

.pv-value {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.9rem;
  color: #c9d1d9;
}

.pv-value--text {
  display: block;
  line-height: 1.5;
  font-family: Georgia, 'Times New Roman', serif;
  font-style: italic;
  color: #444;
  background-color: lightgray;
  padding: 0.5rem 0.75rem;
}

.pv-show-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.6rem;
  margin-bottom: 0.6rem;
  border: 1px solid v.$border-color;
  border-radius: 4px;
  background: v.$surface-raised;
  color: #c9d1d9;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #34495e;
    border-color: v.$primary-color;
    color: #fff;
  }

  svg {
    flex-shrink: 0;
  }
}

.pv-swatch {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 0;
  flex-shrink: 0;
}
</style>
