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
  <div class="event-strip">
    <!-- Loading -->
    <div v-if="loading" class="event-strip__loading">
      <div class="event-strip__skeleton" />
    </div>

    <!-- Error -->
    <div v-else-if="error" class="event-strip__error">
      <i class="pi pi-exclamation-circle"></i>
      <span>{{ error }}</span>
    </div>

    <!-- Viewer -->
    <div v-else-if="stripUrl && meta.frameCount > 0" class="event-strip__viewer">
      <div
        class="event-strip__stage"
        :class="{ 'event-strip__stage--compact': compact }"
        :style="stageStyle"
        @click="handleStageClick"
      >
        <div
          v-for="(ts, i) in meta.timestamps"
          :key="i"
          class="event-strip__slide"
          :class="{
            'event-strip__slide--active': i === currentIndex,
            'event-strip__slide--fade': animating,
            'event-strip__slide--slide-left': !animating && slideDirection === 'left' && i === currentIndex,
            'event-strip__slide--slide-right': !animating && slideDirection === 'right' && i === currentIndex,
          }"
          :style="{
            backgroundImage: `url(${stripUrl})`,
            backgroundSize: `${meta.frameCount * 100}% 100%`,
            backgroundPosition: bgPosition(i),
          }"
        />
      </div>

      <!-- Controls (hidden in compact mode) -->
      <div v-if="!compact" class="event-strip__controls">
        <template v-if="!animating">
          <button
            class="event-strip__nav-btn"
            :disabled="currentIndex === 0"
            @click="prev"
            title="Previous frame"
          >
            <i class="pi pi-chevron-left"></i>
          </button>
          <span class="event-strip__counter">
            {{ formatTimestamp(meta.timestamps[currentIndex] ?? 0) }}
            <span class="event-strip__counter-of">{{ currentIndex + 1 }} / {{ meta.frameCount }}</span>
          </span>
          <button
            class="event-strip__nav-btn"
            :disabled="currentIndex === meta.frameCount - 1"
            @click="next"
            title="Next frame"
          >
            <i class="pi pi-chevron-right"></i>
          </button>
        </template>
        <span v-else class="event-strip__counter event-strip__counter--anim">
          {{ formatTimestamp(meta.timestamps[currentIndex] ?? 0) }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onBeforeUnmount, computed } from 'vue'
import { framesService, type StripMeta } from '@/services/api'

const props = defineProps<{
  videoFilename: string
  startTime: number
  endTime: number
  frames?: number
  compact?: boolean
}>()

const emit = defineEmits<{
  'frame-click': [timestamp: number]
  'mode-change': [animating: boolean]
  'update:currentTimestamp': [timestamp: number]
}>()

const loading = ref(false)
const error = ref<string | null>(null)
const stripUrl = ref<string | null>(null)
const meta = ref<StripMeta>({ timestamps: [], frameWidth: 200, frameHeight: 0, frameCount: 0 })

const stageStyle = computed(() => {
  const { frameWidth, frameHeight } = meta.value
  if (frameWidth > 0 && frameHeight > 0) {
    return { aspectRatio: `${frameWidth} / ${frameHeight}` }
  }
  return {}
})

const currentIndex = ref(0)
const animating = ref(true)
const slideDirection = ref<'left' | 'right' | null>(null)
let animationTimer: ReturnType<typeof setInterval> | null = null

const currentTimestamp = computed(() =>
  meta.value.timestamps[currentIndex.value] ?? props.startTime
)

function bgPosition(i: number): string {
  if (meta.value.frameCount <= 1) {
    return '0 0'
  }
  const pct = (i / (meta.value.frameCount - 1)) * 100
  return `${pct}% 0`
}

function formatTimestamp(seconds: number): string {
  if (seconds == null || isNaN(seconds)) {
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

function startAnimation() {
  stopAnimation()
  animating.value = true
  emit('mode-change', true)
  const interval = props.compact ? 1000 : 1500
  animationTimer = setInterval(() => {
    currentIndex.value = (currentIndex.value + 1) % meta.value.frameCount
    emit('update:currentTimestamp', currentTimestamp.value)
  }, interval)
}

function stopAnimation() {
  if (animationTimer) {
    clearInterval(animationTimer)
    animationTimer = null
  }
}

function handleStageClick() {
  if (props.compact) {
    return
  }
  if (animating.value) {
    stopAnimation()
    animating.value = false
    slideDirection.value = null
    emit('mode-change', false)
    emit('update:currentTimestamp', currentTimestamp.value)
  } else {
    startAnimation()
  }
}

function prev() {
  if (currentIndex.value <= 0) {
    return
  }
  slideDirection.value = 'right'
  currentIndex.value--
  emit('update:currentTimestamp', currentTimestamp.value)
  clearSlideDirection()
}

function next() {
  if (currentIndex.value >= meta.value.frameCount - 1) {
    return
  }
  slideDirection.value = 'left'
  currentIndex.value++
  emit('update:currentTimestamp', currentTimestamp.value)
  clearSlideDirection()
}

let slideTimer: ReturnType<typeof setTimeout> | null = null
function clearSlideDirection() {
  if (slideTimer) {
    clearTimeout(slideTimer)
  }
  slideTimer = setTimeout(() => { slideDirection.value = null }, 350)
}

let currentObjectUrl: string | null = null
let abortController: AbortController | null = null

function revokeOldUrl() {
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl)
    currentObjectUrl = null
  }
}

function abortInFlight() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
}

async function fetchStrip() {
  if (!props.videoFilename || props.endTime <= props.startTime) {
    return
  }

  abortInFlight()
  loading.value = true
  error.value = null
  revokeOldUrl()
  stripUrl.value = null
  stopAnimation()

  const controller = new AbortController()
  abortController = controller

  try {
    const result = await framesService.getStrip(
      props.videoFilename,
      props.startTime,
      props.endTime,
      props.frames,
      controller.signal,
    )
    if (controller.signal.aborted) {
      return
    }
    currentObjectUrl = result.url
    stripUrl.value = result.url
    meta.value = result.meta
    currentIndex.value = 0
    animating.value = true
    emit('mode-change', true)
    startAnimation()
  } catch (e: any) {
    if (e.name === 'AbortError') {
      return
    }
    error.value = e.message || 'Failed to load thumbnails'
  } finally {
    if (abortController === controller) {
      abortController = null
    }
    loading.value = false
  }
}

watch(
  () => [props.videoFilename, props.startTime, props.endTime, props.frames],
  fetchStrip,
  { immediate: true },
)

onBeforeUnmount(() => {
  abortInFlight()
  revokeOldUrl()
  stopAnimation()
  if (slideTimer) {
    clearTimeout(slideTimer)
  }
})

defineExpose({ currentTimestamp })
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;

.event-strip {
  width: 100%;

  &__loading {
    display: flex;
  }

  &__skeleton {
    width: 100%;
    aspect-ratio: 16 / 9;
    border-radius: 4px;
    background: linear-gradient(90deg, v.$surface-raised 25%, v.$surface-color 50%, v.$surface-raised 75%);
    background-size: 200% 100%;
    animation: shimmer 1.5s infinite;
  }

  &__error {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: v.$text-muted;
    font-size: 0.8rem;
    padding: 0.5rem 0;

    i { font-size: 0.9rem; }
  }

  &__viewer {
    width: 100%;
  }

  &__stage {
    position: relative;
    width: 100%;
    overflow: hidden;
    border-radius: 4px;
    border: 1px solid v.$border-color;
    cursor: pointer;

    &--compact {
      cursor: default;
      border: none;
      border-radius: 3px;
    }
  }

  &__slide {
    position: absolute;
    inset: 0;
    background-repeat: no-repeat;
    opacity: 0;
    pointer-events: none;

    &--active {
      opacity: 1;
      pointer-events: auto;
    }

    &--fade {
      transition: opacity 0.6s ease;
    }

    &--slide-left {
      animation: slideInFromRight 0.3s ease both;
    }

    &--slide-right {
      animation: slideInFromLeft 0.3s ease both;
    }
  }

  &__controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    margin-top: 4px;
    min-height: 26px;
  }

  &__nav-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border: 1px solid v.$border-color;
    border-radius: 4px;
    background: v.$surface-raised;
    color: v.$text-secondary;
    cursor: pointer;
    transition: all 0.15s;
    padding: 0;

    i { font-size: 0.7rem; }

    &:hover:not(:disabled) {
      background: v.$surface-color;
      border-color: v.$primary-color;
      color: v.$text-color;
    }

    &:disabled {
      opacity: 0.3;
      cursor: default;
    }
  }

  &__counter {
    font-size: 0.75rem;
    color: v.$text-secondary;
    font-variant-numeric: tabular-nums;
    text-align: center;
    min-width: 80px;

    &--anim {
      color: v.$text-muted;
    }
  }

  &__counter-of {
    display: inline-block;
    margin-left: 0.35rem;
    color: v.$text-muted;
    font-size: 0.65rem;
  }
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

@keyframes slideInFromRight {
  from { transform: translateX(30%); opacity: 0.4; }
  to   { transform: translateX(0);   opacity: 1; }
}

@keyframes slideInFromLeft {
  from { transform: translateX(-30%); opacity: 0.4; }
  to   { transform: translateX(0);    opacity: 1; }
}
</style>
