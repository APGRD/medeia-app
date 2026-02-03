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
  <div
    v-show="event"
    class="tl-tooltip"
    :class="{ 'tl-tooltip--with-preview': stripEvent }"
    :style="{ left: position.x + 'px', top: position.y + 'px' }"
  >
    <template v-if="event">
      <div class="tl-tooltip__type">
        <span
          class="tl-tooltip__swatch"
          :style="{ backgroundColor: event.color }"
        ></span>
        {{ event.typeLabel }}
      </div>
      <div class="tl-tooltip__label">{{ event.label }}</div>
      <div class="tl-tooltip__time">
        {{ formatTime(event.startTime) }} &ndash;
        {{ formatTime(event.endTime) }}
        ({{ formatDuration(event.duration) }})
      </div>
      <div v-if="stripEvent" class="tl-tooltip__preview">
        <EventThumbnailStrip
          compact
          :video-filename="videoFilename!"
          :start-time="stripEvent.startTime"
          :end-time="stripEvent.endTime"
          :frames="4"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import { formatTime, formatDuration } from '../utils/time'
import EventThumbnailStrip from './EventThumbnailStrip.vue'
import type { TimelineEvent } from '../types/timeline'

const props = defineProps<{
  event: TimelineEvent | null
  position: { x: number; y: number }
  videoFilename: string | undefined
}>()

const STRIP_DELAY = 300

const stripEvent = ref<TimelineEvent | null>(null)
let stripTimer: ReturnType<typeof setTimeout> | null = null

watch(() => props.event, (event) => {
  if (stripTimer) {
    clearTimeout(stripTimer)
    stripTimer = null
  }
  stripEvent.value = null
  if (event && props.videoFilename) {
    stripTimer = setTimeout(() => {
      stripEvent.value = event
    }, STRIP_DELAY)
  }
})

onUnmounted(() => {
  if (stripTimer) {
    clearTimeout(stripTimer)
  }
})
</script>

<style scoped lang="scss">
.tl-tooltip {
  position: fixed;
  z-index: 9999;
  background: rgba(0, 0, 0, 0.88);
  color: #fff;
  padding: 0.5rem 0.75rem;
  border-radius: 5px;
  font-size: 0.78rem;
  line-height: 1.5;
  pointer-events: none;
  max-width: 320px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);

  &--with-preview {
    width: 240px;
  }
}

.tl-tooltip__preview {
  margin-top: 0.4rem;
  margin-bottom: 0.4rem;
  border-top: 1px solid rgba(255, 255, 255, 0.15);
  padding-top: 0.4rem;
}

.tl-tooltip__type {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-weight: 600;
  margin-bottom: 0.15rem;
}

.tl-tooltip__swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 0;
}

.tl-tooltip__label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 300px;
}

.tl-tooltip__time {
  color: #bbb;
  font-size: 0.72rem;
}
</style>
