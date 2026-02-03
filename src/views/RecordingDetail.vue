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
  <div class="video-view">
    <div class="container">
      <!-- Back link -->
      <router-link to="/recordings" class="video-view__back">
        <i class="pi pi-arrow-left"></i> Back to recordings
      </router-link>

      <template v-if="videoInfo">
        <!-- Header: info left, video right -->
        <div class="video-view__header">
          <div class="video-view__info">
            <h4 class="video-view__heading">{{ videoInfo.title || videoInfo.filename }}</h4>
            <div class="video-view__meta">
              <span class="video-view__meta-item">
                <span>Filename:</span> {{ videoInfo.filename }}
              </span>
              <span class="video-view__meta-item">
                <span>Duration:</span> {{ formatTs(videoInfo.duration) }}
              </span>
              <span v-if="videoInfo.width && videoInfo.height" class="video-view__meta-item">
                <span>Resolution:</span> {{ videoInfo.width }} &times; {{ videoInfo.height }}
              </span>
              <span v-if="videoInfo.format" class="video-view__meta-item">
                <span>Format:</span> {{ videoInfo.format }}
              </span>
              <span v-if="videoInfo.id" class="video-view__meta-item">
                <span>Media ID:</span> <code>{{ videoInfo.id }}</code>
              </span>
            </div>
          </div>

          <div class="video-view__player">
            <video
              ref="videoEl"
              :src="videoSrc"
              controls
              preload="metadata"
              class="video-view__video"
              @loadedmetadata="onLoadedMetadata"
            >
              Your browser does not support the video tag.
            </video>
          </div>
        </div>

        <!-- ASR Transcript -->
        <section v-if="asrSegments.length > 0" class="video-view__section">
          <h2>Transcript</h2>
          <div class="video-view__transcript">
            <div
              v-for="(seg, i) in asrSegments"
              :key="i"
              class="video-view__transcript-line"
              @click="seekTo(seg.start)"
            >
              <span class="video-view__transcript-ts">{{ formatTs(seg.start) }}</span>
              <span class="video-view__transcript-text">{{ seg.text }}</span>
            </div>
          </div>
        </section>
      </template>

      <!-- Fallback when no video info in store -->
      <div v-else class="video-view__empty">
        <i class="pi pi-video" style="font-size: 2.5rem; opacity: 0.3"></i>
        <p>No video data available.</p>
        <p class="video-view__empty-hint">
          Open a video from the
          <router-link to="/recordings">Recordings</router-link>
          search results.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useWiseSearchStore } from '@/stores/wiseSearch'
import type { ASRSegment } from '@/types/wise'
import { formatTimestamp } from '@/types/wise'
import { getMediaUrl } from '@/services/wiseApi'

const route = useRoute()
const store = useWiseSearchStore()
const videoEl = ref<HTMLVideoElement | null>(null)

const mediaId = computed(() => route.params.mediaId as string)

const videoInfo = computed(() => {
  if (store.selectedVideoInfo && store.selectedVideoInfo.id === mediaId.value) {
    return store.selectedVideoInfo
  }
  const fromResults = store.searchResults.Video.mediaInfo.get(mediaId.value)
    ?? store.searchResults.VideoAudio.mediaInfo.get(mediaId.value)
  return fromResults ?? null
})

const videoSrc = computed(() => getMediaUrl(mediaId.value))

const asrSegments = computed<ASRSegment[]>(() => videoInfo.value?.asrSegments ?? [])

const startTime = computed(() => {
  const t = route.query.t
  return t ? Number(t) : 0
})

function formatTs(seconds: number) {
  return formatTimestamp(seconds)
}

function seekTo(time: number) {
  if (videoEl.value) {
    videoEl.value.currentTime = time
    videoEl.value.play()
  }
}

function onLoadedMetadata() {
  if (videoEl.value && startTime.value > 0) {
    videoEl.value.currentTime = startTime.value
  }
}

onMounted(async () => {
  if (!store.projectInfo.project_name) {
    await store.fetchProjectInfo()
  }
})
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;

.video-view {
  padding: 2rem 0;

  &__back {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    color: v.$text-secondary;
    text-decoration: none;
    font-size: 0.9rem;
    margin-bottom: 1rem;
    transition: color 0.15s;

    &:hover {
      color: v.$primary-color;
    }
  }

  &__header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 2rem;
    margin-bottom: 1.5rem;
  }

  &__info {
    flex: 1;
    min-width: 0;
  }

  &__heading {
    color: v.$text-color;
    margin: 0 0 0.75rem;
    line-height: 1.3;
  }

  &__meta {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.9rem;
    color: v.$text-secondary;

    code {
      font-family: monospace;
      font-size: 0.8rem;
    }
  }

  &__meta-item {
    span:first-child {
      color: v.$text-muted;
      font-weight: 500;
    }
  }

  &__player {
    flex-shrink: 0;
    width: 100%;
    max-width: 800px;
    background: #000;
    border-radius: 8px;
    overflow: hidden;
  }

  &__video {
    width: 100%;
    display: block;
  }

  &__section {
    background: v.$surface-color;
    border: 1px solid v.$border-color;
    border-radius: 8px;
    padding: 1.25rem;

    h2 {
      font-size: 1rem;
      color: v.$text-color;
      margin: 0 0 1rem;
      padding-bottom: 0.5rem;
      border-bottom: 1px solid v.$border-color;
    }
  }

  &__transcript {
    max-height: 400px;
    overflow-y: auto;
    border: 1px solid v.$border-color;
    border-radius: 6px;
  }

  &__transcript-line {
    display: flex;
    gap: 0.75rem;
    padding: 0.5rem 0.75rem;
    font-size: 0.875rem;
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
    flex-shrink: 0;
    font-family: monospace;
    color: v.$primary-color;
    font-size: 0.8rem;
    min-width: 4rem;
  }

  &__transcript-text {
    line-height: 1.5;
  }

  &__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 4rem 2rem;
    color: v.$text-muted;
    text-align: center;

    p {
      margin-top: 1rem;
    }
  }

  &__empty-hint {
    font-size: 0.875rem;

    a {
      color: v.$primary-color;
    }
  }
}

@media (max-width: 900px) {
  .video-view__header {
    flex-direction: column;
  }

  .video-view__player {
    max-width: 100%;
  }
}
</style>
