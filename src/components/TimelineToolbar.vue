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
  <div class="tl-toolbar" @click.stop>
    <div class="tl-toolbar__row">
      <div class="tl-toolbar__group">
        <span class="tl-toolbar__label fixed-width-75">Events:</span>
        <div class="tl-filters">
          <button
            v-for="et in eventTypeConfig"
            :key="et.key"
            class="app-btn"
            :class="{ 'app-btn--active': activeFilters.has(et.key) }"
            @click="toggleFilter(et.key)"
          >
            <span class="tl-filter-swatch" :style="{ backgroundColor: et.color }"></span>
            {{ et.label }}
          </button>
        </div>
      </div>

      <div class="tl-toolbar__group">
        <span class="tl-toolbar__label">Time range:</span>
        <div class="app-btn-group">
          <button
            :class="{ active: eventsScope === 'all' }"
            @click.stop="eventsScope = 'all'"
          >
            All
          </button>
          <button
            :class="{ active: eventsScope === 'selected' }"
            :disabled="!hasAnySelection"
            @click.stop="eventsScope = 'selected'"
          >
            Selected
          </button>
        </div>
      </div>
    </div>

    <div class="tl-toolbar__row">
      <div class="tl-toolbar__group">
        <span class="tl-toolbar__label fixed-width-75">Layout:</span>
        <div class="app-btn-group">
          <button :class="{ active: layoutMode === 'wrap' }" @click="layoutMode = 'wrap'">
            Wrapped
          </button>
          <button
            :class="{ active: layoutMode === 'continuous' }"
            @click="layoutMode = 'continuous'"
          >
            Continuous
          </button>
        </div>
      </div>

      <div v-if="layoutMode === 'continuous'" class="tl-toolbar__group">
        <span class="tl-toolbar__label">Orientation:</span>
        <div class="app-btn-group">
          <button
            :class="{ active: continuousOrientation === 'horizontal' }"
            @click="continuousOrientation = 'horizontal'"
          >
            Horizontal
          </button>
          <button
            :class="{ active: continuousOrientation === 'vertical' }"
            @click="continuousOrientation = 'vertical'"
          >
            Vertical
          </button>
        </div>
      </div>

      <div class="tl-toolbar__group">
        <span class="tl-toolbar__label">Display:</span>
        <div class="app-btn-group">
          <button :class="{ active: !useLanes }" @click="useLanes = false">Overlapping</button>
          <button :class="{ active: useLanes }" @click="useLanes = true">
            Separate Lanes
          </button>
        </div>
      </div>

      <div class="tl-toolbar__group">
        <span class="tl-toolbar__label">Zoom:</span>
        <input
          type="range"
          v-model.number="zoomLevel"
          min="1"
          max="60"
          step="0.5"
          class="tl-zoom-slider"
        />
        <span class="tl-zoom-value">{{ zoomLevel.toFixed(1) }}&times;</span>
      </div>
    </div>

    <div class="tl-toolbar__row tl-toolbar__row--info">
      <div class="tl-transport">
        <button
          class="tl-transport-btn"
          title="Rewind to start"
          @click="$emit('rewind')"
        >
          <i class="pi pi-step-backward"></i>
        </button>
        <button
          class="tl-transport-btn"
          :title="isVideoPlaying ? 'Pause' : 'Play'"
          @click="$emit('toggle-play-pause')"
        >
          <i :class="isVideoPlaying ? 'pi pi-pause' : 'pi pi-play'"></i>
        </button>
      </div>
      <template v-if="eventsScope === 'selected' && selectionRange">
        <span>{{ displayedEventsCount }} of {{ filteredEventsCount }} events (selected)</span>
        <span>&middot;</span>
        <span>Range: {{ formatTime(selectionRange.start) }} &ndash; {{ formatTime(selectionRange.end) }}</span>
      </template>
      <template v-else>
        <span>{{ filteredEventsCount }} events</span>
        <span>&middot;</span>
        <span>Duration: {{ formatTime(totalDuration) }}</span>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatTime } from '../utils/time'

export interface EventTypeOption {
  key: string
  label: string
  color: string
}

const props = defineProps<{
  eventTypeConfig: EventTypeOption[]
  hasAnySelection: boolean
  filteredEventsCount: number
  displayedEventsCount: number
  selectionRange: { start: number; end: number } | null
  totalDuration: number
  isVideoPlaying: boolean
}>()

defineEmits<{
  'rewind': []
  'toggle-play-pause': []
}>()

const layoutMode = defineModel<'wrap' | 'continuous'>('layoutMode', { required: true })
const continuousOrientation = defineModel<'horizontal' | 'vertical'>('continuousOrientation', { required: true })
const useLanes = defineModel<boolean>('useLanes', { required: true })
const zoomLevel = defineModel<number>('zoomLevel', { required: true })
const eventsScope = defineModel<'all' | 'selected'>('eventsScope', { required: true })
const activeFilters = defineModel<Set<string>>('activeFilters', { required: true })

function toggleFilter(type: string) {
  const filters = new Set(activeFilters.value)
  if (filters.has(type)) {
    filters.delete(type)
  } else {
    filters.add(type)
  }
  activeFilters.value = filters
}
</script>

<style scoped lang="scss">
@import '../styles/main.scss';

.tl-toolbar {
  margin-bottom: 1.25rem;
}

.tl-toolbar__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem 2rem;

  & + & {
    margin-top: 0.75rem;
    padding-top: 0.75rem;
    border-top: 1px solid #3a4249;
  }
}

.tl-toolbar__row--info {
  font-size: 0.85rem;
  color: #6b7785;
  gap: 0.5rem;
}

.tl-toolbar__group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.tl-toolbar__label {
  font-weight: 600;
  font-size: 0.85rem;
  color: #a0aab4;
  white-space: nowrap;
}

.tl-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.tl-filter-swatch {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 0;
}

.tl-zoom-slider {
  width: 120px;
  accent-color: #3498db;
}

.tl-zoom-value {
  font-size: 0.8rem;
  color: #8899a6;
  min-width: 3em;
}

.tl-transport {
  display: flex;
  gap: 0.25rem;
}

.tl-transport-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
  border: 1px solid #3a4249;
  border-radius: 4px;
  background: #2c3e50;
  color: #a0aab4;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    background: #34495e;
    border-color: #3498db;
    color: #fff;
  }

  svg {
    flex-shrink: 0;
  }
}
</style>
