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
  <div class="transcription-timeline">
    <div class="container">
      <div v-if="loading" class="loading">Loading transcription...</div>
      <div v-if="error" class="error">{{ error }}</div>

      <div v-if="!loading && currentTranscription" class="tl-layout">
        <div class="tl-sticky-container" ref="stickyContainerEl">
          <!-- Header -->
          <div class="tl-header">
            <div class="tl-header__info">
              <span class="tl-uppercase-title-small">Timeline</span>
              <p class="tl-subtitle">
                <router-link :to="`/transcription/${route.params.id}`" class="tl-back">
                  <h1>{{ currentTranscription.title }}</h1>
                </router-link>
              </p>
            </div>

            <div class="tl-header__overview" ref="overviewContainer">
              <div class="tl-overview-bar">
                <div class="tl-overview-bar__left">
                  <span class="tl-uppercase-title-small">Overview</span><span class="small-text">Drag handles to select time range</span>
                </div>
                <span v-if="hasTimeRangeSelection" class="tl-overview-range">
                  {{ formatTime(timeRangeStart) }} &ndash; {{ formatTime(timeRangeEnd) }}
                  <button class="tl-overview-reset" @click.stop="resetTimeRange">Reset</button>
                </span>
              </div>
              <svg ref="overviewSvgEl"></svg>
            </div>
          </div>

          <!-- Toolbar -->
          <TimelineToolbar
            v-model:layout-mode="layoutMode"
            v-model:continuous-orientation="continuousOrientation"
            v-model:use-lanes="useLanes"
            v-model:zoom-level="zoomLevel"
            v-model:events-scope="eventsScope"
            v-model:active-filters="activeFilters"
            :event-type-config="eventTypeConfig"
            :has-any-selection="hasAnySelection"
            :filtered-events-count="filteredEvents.length"
            :displayed-events-count="displayedEvents.length"
            :selection-range="selectionRange"
            :total-duration="totalDuration"
            :is-video-playing="isVideoPlaying"
            @rewind="onToolbarRewind"
            @toggle-play-pause="onToolbarTogglePlayPause"
          />
        </div>

        <!-- Main body: viz + preview -->
        <div class="tl-body">
          <div
            class="tl-viz-scroll"
            :class="{
              'tl-viz-scroll--horizontal': layoutMode === 'continuous' && continuousOrientation === 'horizontal',
              'tl-viz-scroll--vertical': layoutMode === 'continuous' && continuousOrientation === 'vertical',
            }"
          >
            <div class="tl-viz" ref="vizContainer" @click="clearSelection">
              <svg ref="svgEl"></svg>
            </div>
          </div>

          <TimelineEventDetail
            ref="timelineDetailRef"
            :event="selectedEvent"
            :media-url="currentTranscription.mediaUrl"
            :transcription-title="currentTranscription.title"
            :events-scope="eventsScope"
            :sticky-style="previewStickyStyle"
            @timeupdate="onVideoTimeUpdate"
            @play="onVideoPlay"
            @pause="onVideoPaused"
            @scroll-to-event="scrollToSelectedEvent"
          />
        </div>
      </div>
    </div>

    <!-- Tooltip -->
    <TimelineTooltip
      :event="hoveredEvent"
      :position="tooltipPos"
      :video-filename="currentTranscription?.mediaUrl"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useTranscriptionsStore } from '../stores/transcriptions'
import * as d3 from 'd3'
import eventVars from '../styles/events.module.scss'
import { formatTime } from '../utils/time'
import type { TimelineEvent } from '../types/timeline'
import TimelineToolbar from '../components/TimelineToolbar.vue'
import TimelineEventDetail from '../components/TimelineEventDetail.vue'
import TimelineTooltip from '../components/TimelineTooltip.vue'

// ── Types ────────────────────────────────────

interface RenderRect {
  x: number
  y: number
  width: number
  height: number
  color: string
  opacity: number
  event: TimelineEvent | null
  key: string
  roundedTop: boolean
  roundedRight: boolean
}

// ── Constants ────────────────────────────────

const BG_COLOR = eventVars.eventBackgroundColor ?? '#2c3640'
const FG_COLOR = eventVars.eventForegroundColor ?? '#f5f5f5'
const SELECTED_STROKE = eventVars.eventSelectedColor ?? '#e2e8f0'
const SELECTED_STROKE_WIDTH = parseInt(eventVars.eventSelectedStrokeWidth ?? '3')

const EVENT_COLORS: Record<string, string> = {
  act: eventVars.eventActColor ?? '#FAC05E',
  scene: eventVars.eventSceneColor ?? '#DFDAB8',
  utterance: eventVars.eventUtteranceColor ?? '#3FA7D6',
  bodyCount: eventVars.eventBodyCountColor ?? '#59CD90',
  stage: eventVars.eventStageColor ?? '#6B74F7',
  set: eventVars.eventSetColor ?? '#E67E22',
  action: eventVars.eventActionColor ?? '#E74C3C',
  entrance: eventVars.eventEntranceColor ?? '#1ABC9C',
  exit: eventVars.eventExitColor ?? '#8E44AD',
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  act: 'Act',
  scene: 'Scene',
  utterance: 'Utterance',
  bodyCount: 'Body Count',
  stage: 'Stage',
  set: 'Set',
  action: 'Action',
  entrance: 'Entrance',
  exit: 'Exit',
}

const EVENT_TYPE_ORDER = ['act', 'scene',  'stage', 'set', 'bodyCount', 'utterance','action', 'entrance', 'exit'] as const
const LANE_HEIGHT = 40
const ROW_GAP = 16
const LANE_GAP = 1
const LANE_LABEL_WIDTH = 100
const MIN_RECT_WIDTH = 2
const OVERLAPPING_BORDER_RADIUS = 20
const TRANSITION_MS = 300

const OVERLAPPING_HEIGHTS: Record<string, number> = {
  act: 180,
  scene: 160,
  stage: 140,
  set: 120,
  bodyCount: 100,
  utterance: 80,
  action: 60,
  entrance: 40,
  exit: 20,
}

const ROW_HEIGHT_OVERLAPPING = Math.max(...Object.values(OVERLAPPING_HEIGHTS))

const BANDH = 4
const OVERVIEW_BAND_GAP = 2
const OVERVIEW_PAD = { top: 12, bottom: 22, left: 4, right: 4 }
const OVERVIEW_HEIGHT =
  OVERVIEW_PAD.top +
  EVENT_TYPE_ORDER.length * BANDH +
  (EVENT_TYPE_ORDER.length - 1) * OVERVIEW_BAND_GAP +
  OVERVIEW_PAD.bottom

const eventTypeConfig = EVENT_TYPE_ORDER.map((key) => ({
  key,
  label: EVENT_TYPE_LABELS[key] ?? key,
  color: EVENT_COLORS[key] ?? '#999',
}))

// ── Route & Store ────────────────────────────

const route = useRoute()
const store = useTranscriptionsStore()
const { currentTranscription, loading, error } = storeToRefs(store)

// ── Layout Persistence ───────────────────────

const LAYOUT_STORAGE_KEY = 'tl-layout-prefs'

interface LayoutPrefs {
  layoutMode: 'wrap' | 'continuous'
  continuousOrientation: 'horizontal' | 'vertical'
  useLanes: boolean
  zoomLevel: number
  activeFilters: string[]
}

function loadLayoutPrefs(): Partial<LayoutPrefs> {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (!raw) {
      return {}
    }
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

function saveLayoutPrefs() {
  localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({
    layoutMode: layoutMode.value,
    continuousOrientation: continuousOrientation.value,
    useLanes: useLanes.value,
    zoomLevel: zoomLevel.value,
    activeFilters: [...activeFilters.value],
  }))
}

// ── UI State ─────────────────────────────────

const saved = loadLayoutPrefs()
const layoutMode = ref<'wrap' | 'continuous'>(saved.layoutMode ?? 'wrap')
const continuousOrientation = ref<'horizontal' | 'vertical'>(saved.continuousOrientation ?? 'horizontal')
const useLanes = ref(saved.useLanes ?? false)
const zoomLevel = ref(saved.zoomLevel ?? 1)
const activeFilters = ref(new Set<string>(
  saved.activeFilters?.length ? saved.activeFilters.filter(f => (EVENT_TYPE_ORDER as readonly string[]).includes(f)) : [...EVENT_TYPE_ORDER]
))
const selectedEvent = ref<TimelineEvent | null>(null)
const hoveredEvent = ref<TimelineEvent | null>(null)
const tooltipPos = ref({ x: 0, y: 0 })
const eventsScope = ref<'all' | 'selected'>('all')
const isVideoPlaying = ref(false)
const videoCurrentTime = ref(0)

// DOM refs
const timelineDetailRef = ref<{
  seekToTime: (time: number) => void
  togglePlayPause: () => void
  isPlaying: boolean
} | null>(null)
const vizContainer = ref<HTMLElement | null>(null)
const svgEl = ref<SVGSVGElement | null>(null)
const containerWidth = ref(0)
const overviewSvgEl = ref<SVGSVGElement | null>(null)
const overviewContainer = ref<HTMLElement | null>(null)
const overviewWidth = ref(0)
const stickyContainerEl = ref<HTMLElement | null>(null)
const stickyContainerHeight = ref(0)
const timeRangeStart = ref(0)
const timeRangeEnd = ref(0)

const previewStickyStyle = computed(() => {
  const top = stickyContainerHeight.value + 8
  return {
    top: `${top}px`,
    maxHeight: `calc(100vh - ${top + 16}px)`,
  }
})

// ── Timeline Lookup ──────────────────────────

const timelineLookup = computed<Map<string, number>>(() => {
  const map = new Map<string, number>()
  const timeline = currentTranscription.value?.timeline
  if (!timeline) {
    return map
  }
  for (const entry of timeline) {
    if (entry.id) {
      const val = parseFloat(entry.interval)
      map.set(entry.id, isNaN(val) ? 0 : val)
    }
  }
  return map
})

function resolveTimeRef(ref: string): number | null {
  if (!ref) {
    return null
  }
  const id = ref.replace(/^#/, '')
  const val = timelineLookup.value.get(id)
  return val !== undefined ? val : null
}

// ── Actor Lookup ─────────────────────────────

const actorLookup = computed<Map<string, string>>(() => {
  const map = new Map<string, string>()
  const cast = currentTranscription.value?.cast
  if (!cast) {
    return map
  }
  for (const member of cast) {
    if (member.roleId && member.actor) {
      map.set(`#${member.roleId}`, member.actor)
    }
  }
  return map
})

// ── Event Extraction ─────────────────────────

const allEvents = computed<TimelineEvent[]>(() => {
  const t = currentTranscription.value
  if (!t) {
    return []
  }

  const events: TimelineEvent[] = []
  let counter = 0

  function pushEvent(
    type: string,
    label: string,
    startRef: string,
    endRef: string,
    data: Record<string, any>,
  ) {
    const s = resolveTimeRef(startRef)
    const e = resolveTimeRef(endRef)
    if (s === null || e === null || e <= s) {
      return
    }
    events.push({
      id: `${type}-${counter++}`,
      type: type as TimelineEvent['type'],
      typeLabel: EVENT_TYPE_LABELS[type] || type,
      label,
      startTime: s,
      endTime: e,
      duration: e - s,
      data,
      color: EVENT_COLORS[type] || '#999',
    })
  }

  function extractUtterances(utterances: any[]) {
    for (const u of utterances) {
      const character = u.role || 'Unknown'
      const text = (u.text || '').substring(0, 80)
      const actor = actorLookup.value.get(u.who) || null
      pushEvent('utterance', `${character}: ${text}`, u.start, u.end, {
        ...u,
        actorName: actor,
      })
    }
  }

  // Acts
  for (const act of t.acts || []) {
    const [startRef, endRef] = (act.synch || '').split(/\s+/)
    pushEvent('act', act.heading || `Act ${act.number}`, startRef, endRef, act)

    for (const bc of act.bodyCount || []) {
      pushEvent(
        'bodyCount',
        `Body count: ${bc.count}`,
        bc.start,
        bc.end,
        bc,
      )
    }

    extractUtterances(act.utterances || [])

    for (const scene of act.scenes || []) {
      const [sStart, sEnd] = (scene.synch || '').split(/\s+/)
      pushEvent('scene', scene.heading || `Scene ${scene.number}`, sStart, sEnd, scene)
      for (const bc of scene.bodyCount || []) {
        pushEvent('bodyCount', `Body count: ${bc.count}`, bc.start, bc.end, bc)
      }
      extractUtterances(scene.utterances || [])
    }
  }

  // Standalone scenes
  for (const scene of t.scenes || []) {
    const [sStart, sEnd] = (scene.synch || '').split(/\s+/)
    pushEvent('scene', scene.heading || `Scene ${scene.number}`, sStart, sEnd, scene)
    for (const bc of scene.bodyCount || []) {
      pushEvent(
        'bodyCount',
        `Body count: ${bc.count}`,
        bc.start,
        bc.end,
        bc,
      )
    }
    extractUtterances(scene.utterances || [])
  }

  // Orphan utterances
  extractUtterances(t.orphanUtterances || [])

  // Orphan bodyCount (outside acts/scenes)
  for (const bc of t.orphanBodyCount || []) {
    pushEvent('bodyCount', `Body count: ${bc.count}`, bc.start, bc.end, bc)
  }

  // Stage events
  for (const s of t.stage || []) {
    pushEvent('stage', `Stage: ${s.type || s.setting || 'event'}`, s.start, s.end, s)
  }

  // Set events
  for (const s of t.set || []) {
    const label = s.type || s.stageType || s.text || 'Set'
    pushEvent('set', typeof label === 'string' ? label : 'Set', s.start, s.end, s)
  }

  // Action events
  for (const a of t.action || []) {
    const whoLabel = a.who ? (actorLookup.value.get(a.who) || a.who.replace(/^#/, '')) : ''
    const label = a.text || a.description || (whoLabel ? `Action: ${whoLabel}` : 'Action')
    pushEvent('action', typeof label === 'string' ? label : 'Action', a.start, a.end, a)
  }

  // Entrance events
  for (const e of t.entrance || []) {
    const whoLabel = e.who ? (actorLookup.value.get(e.who) || e.who.replace(/^#/, '')) : ''
    const label = e.text || (whoLabel ? `Entrance: ${whoLabel}` : 'Entrance')
    pushEvent('entrance', typeof label === 'string' ? label : 'Entrance', e.start, e.end, e)
  }

  // Exit events
  for (const e of t.exit || []) {
    const whoLabel = e.who ? (actorLookup.value.get(e.who) || e.who.replace(/^#/, '')) : ''
    const label = e.text || (whoLabel ? `Exit: ${whoLabel}` : 'Exit')
    pushEvent('exit', typeof label === 'string' ? label : 'Exit', e.start, e.end, e)
  }

  return events.sort((a, b) => a.startTime - b.startTime || a.endTime - b.endTime)
})

const totalDuration = computed<number>(() => {
  let max = 0
  for (const val of timelineLookup.value.values()) {
    if (val > max) {
      max = val
    }
  }
  return max || 1
})

const hasTimeRangeSelection = computed(() => {
  if (timeRangeEnd.value <= 0) {
    return false
  }
  return timeRangeStart.value > 0.5 || timeRangeEnd.value < totalDuration.value - 0.5
})

const hasAnySelection = computed(() => {
  return hasTimeRangeSelection.value || selectedEvent.value !== null
})

const selectionRange = computed<{ start: number; end: number } | null>(() => {
  if (hasTimeRangeSelection.value) {
    return { start: timeRangeStart.value, end: timeRangeEnd.value }
  }
  if (selectedEvent.value) {
    return { start: selectedEvent.value.startTime, end: selectedEvent.value.endTime }
  }
  return null
})

const filteredEvents = computed<TimelineEvent[]>(() => {
  let events = allEvents.value.filter((e) => activeFilters.value.has(e.type))
  if (hasTimeRangeSelection.value) {
    events = events.filter(
      (e) => e.endTime >= timeRangeStart.value && e.startTime <= timeRangeEnd.value,
    )
  }
  return events
})

const viewStart = computed(() => {
  if (eventsScope.value === 'selected' && selectionRange.value) {
    return selectionRange.value.start
  }
  return 0
})

const viewEnd = computed(() => {
  if (eventsScope.value === 'selected' && selectionRange.value) {
    return selectionRange.value.end
  }
  return totalDuration.value
})

const viewDuration = computed(() => Math.max(0.1, viewEnd.value - viewStart.value))

const displayedEvents = computed<TimelineEvent[]>(() => {
  if (eventsScope.value === 'selected' && selectionRange.value) {
    const { start, end } = selectionRange.value
    return filteredEvents.value.filter(
      (e) => e.endTime >= start && e.startTime <= end,
    )
  }
  return filteredEvents.value
})



function scrollToSelectedEvent() {
  if (!selectedEvent.value || !svgEl.value) {
    return
  }

  const svg = d3.select(svgEl.value)
  let foundEl: SVGPathElement | null = null

  svg.selectAll<SVGPathElement, RenderRect>('.tl-event')
    .each(function () {
      const d = d3.select(this).datum() as RenderRect
      if (d.event?.id === selectedEvent.value!.id && !foundEl) {
        foundEl = this
      }
    })

  const targetEl = foundEl as SVGPathElement | null
  if (!targetEl) {
    return
  }

  const rect = targetEl.getBoundingClientRect()
  const scrollEl = svgEl.value.closest('.tl-viz-scroll') as HTMLElement | null

  if (
    scrollEl &&
    (scrollEl.classList.contains('tl-viz-scroll--horizontal') ||
      scrollEl.classList.contains('tl-viz-scroll--vertical'))
  ) {
    const containerRect = scrollEl.getBoundingClientRect()
    const offsetX = rect.left + rect.width / 2 - containerRect.left - containerRect.width / 2
    const offsetY = rect.top + rect.height / 2 - containerRect.top - containerRect.height / 2
    scrollEl.scrollBy({ left: offsetX, top: offsetY, behavior: 'smooth' })
  } else {
    const targetY = rect.top + window.scrollY - window.innerHeight / 2 + rect.height / 2
    window.scrollTo({ top: targetY, behavior: 'smooth' })
  }
}

function onVideoTimeUpdate(time: number) {
  videoCurrentTime.value = time
  updatePlayhead()
}

function onVideoPlay() {
  isVideoPlaying.value = true
  updatePlayhead()
}

function onVideoPaused() {
  isVideoPlaying.value = false
  updatePlayhead()
}

function onToolbarRewind() {
  seekToTimeFromAxis(0)
}

function onToolbarTogglePlayPause() {
  timelineDetailRef.value?.togglePlayPause()
}

/** Seek video and move playhead to time (called when user clicks timeline axis). */
function seekToTimeFromAxis(time: number) {
  const hadSelection = !!selectedEvent.value
  if (hadSelection) {
    selectedEvent.value = null
    updateSelectionHighlight()
  }
  const t = Math.max(0, Math.min(totalDuration.value, time))
  videoCurrentTime.value = t
  if (hadSelection) {
    nextTick(() => {
      timelineDetailRef.value?.seekToTime(t)
      updatePlayhead()
    })
  } else {
    timelineDetailRef.value?.seekToTime(t)
    updatePlayhead()
  }
}

// ── D3 Rendering ─────────────────────────────

let prevRenderMode = ''

let playheadLayout: {
  mode: 'wrap' | 'continuous-h' | 'continuous-v'
  timeOffset: number
  duration: number
  pxPerSecond: number
  tx: number
  ty: number
  secondsPerRow: number
  numRows: number
  rowContentH: number
  rowGap: number
  contentH: number
  contentW: number
} | null = null

function getActiveLaneTypes(): string[] {
  return EVENT_TYPE_ORDER.filter((t) => activeFilters.value.has(t))
}

function computeMarkerInterval(pxPerSecond: number): number {
  const baseInterval = Math.max(0.5, 60 / zoomLevel.value)
  const minPixelGap = 50
  const minTimeInterval = minPixelGap / pxPerSecond
  const interval = Math.max(baseInterval, minTimeInterval)
  const nice = [0.5, 1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600, 900, 1800, 3600]
  for (const n of nice) {
    if (n >= interval) {
      return n
    }
  }
  return Math.ceil(interval / 3600) * 3600
}

function drawTimeMarkersWrapped(
  g: d3.Selection<SVGGElement, unknown, null, undefined>,
  timeOffset: number,
  duration: number,
  pxPerSecond: number,
  numRows: number,
  secondsPerRow: number,
  rowContentH: number,
  rowGap: number,
) {
  g.selectAll('.tl-time-markers').remove()
  const interval = computeMarkerInterval(pxPerSecond)
  const markersG = g.append('g')
    .attr('class', 'tl-time-markers')
    .attr('pointer-events', 'none')

  for (let row = 0; row < numRows; row++) {
    const rowY = row * (rowContentH + rowGap)
    const rowStart = timeOffset + row * secondsPerRow
    const rowEnd = Math.min(timeOffset + (row + 1) * secondsPerRow, timeOffset + duration)
    const firstMarker = Math.ceil(rowStart / interval) * interval

    for (let t = firstMarker; t <= rowEnd; t += interval) {
      const x = (t - rowStart) * pxPerSecond
      const labelY = rowY - 3
      markersG.append('line')
        .attr('x1', x).attr('y1', labelY - 9)
        .attr('x2', x).attr('y2', rowY + rowContentH)
        .attr('stroke', '#aab4be').attr('stroke-width', 0.75)
        .attr('stroke-dasharray', '3,4').attr('opacity', 0.6)
      markersG.append('text')
        .attr('x', x + 3).attr('y', labelY)
        .attr('font-size', '9px').attr('fill', '#c0c8d0').attr('opacity', 0.9)
        .text(formatTime(t))
    }
  }
}

function renderTimeline(shouldAnimate = true) {
  if (!svgEl.value || !containerWidth.value) {
    return
  }
  const svg = d3.select(svgEl.value)

  const events = displayedEvents.value
  const vStart = viewStart.value
  const duration = viewDuration.value
  const cw = containerWidth.value

  const mode = `${layoutMode.value}-${continuousOrientation.value}`
  const modeChanged = mode !== prevRenderMode
  prevRenderMode = mode

  if (modeChanged) {
    svg.selectAll('*').remove()
  } else {
    svg.selectAll('.tl-axis-group, .tl-labels-group').remove()
  }

  const animate = shouldAnimate && !modeChanged

  if (layoutMode.value === 'wrap') {
    renderWrapped(svg, events, vStart, duration, cw, animate)
  } else if (continuousOrientation.value === 'vertical') {
    renderContinuousVertical(svg, events, vStart, duration, cw, animate)
  } else {
    renderContinuous(svg, events, vStart, duration, cw, animate)
  }

  updatePlayhead()
}

function renderWrapped(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  events: TimelineEvent[],
  timeOffset: number,
  duration: number,
  availWidth: number,
  animate: boolean,
) {
  const lanes = useLanes.value
  const laneTypes = lanes ? getActiveLaneTypes() : []
  const laneCount = lanes ? laneTypes.length : 1
  const labelW = lanes ? LANE_LABEL_WIDTH : 0
  const drawWidth = availWidth - labelW
  if (drawWidth <= 0) {
    return
  }

  const MIN_SECONDS_PER_ROW = 0.5
  const baseRows = Math.max(5, Math.min(35, Math.ceil(duration / 300)))
  const secondsPerRow = Math.max(MIN_SECONDS_PER_ROW / zoomLevel.value, duration / (baseRows * zoomLevel.value))
  const pxPerSecond = drawWidth / secondsPerRow
  const numRows = Math.ceil(duration / secondsPerRow)

  const rowContentH = lanes
    ? laneCount * LANE_HEIGHT + Math.max(0, laneCount - 1) * LANE_GAP
    : ROW_HEIGHT_OVERLAPPING
  const topPad = 14
  const svgHeight = topPad + numRows * (rowContentH + ROW_GAP)

  const dur = animate ? TRANSITION_MS : 0

  if (dur > 0) {
    svg.transition().duration(dur).attr('width', availWidth).attr('height', svgHeight)
  } else {
    svg.attr('width', availWidth).attr('height', svgHeight)
  }

  if (lanes && laneTypes.length) {
    const labelG = svg.append('g').attr('class', 'tl-labels-group')
    laneTypes.forEach((type, i) => {
      labelG
        .append('text')
        .attr('x', labelW - 8)
        .attr('y', topPad + i * (LANE_HEIGHT + LANE_GAP) + LANE_HEIGHT / 2 + 4)
        .attr('text-anchor', 'end')
        .attr('font-size', '11px')
        .attr('fill', EVENT_COLORS[type] ?? '#999')
        .attr('font-weight', '400')
        .text(EVENT_TYPE_LABELS[type] ?? type)
    })
  }

  let g = svg.select<SVGGElement>('.tl-data-group')
  if (g.empty()) {
    g = svg.append('g').attr('class', 'tl-data-group').attr('transform', `translate(${labelW}, ${topPad})`)
  } else if (dur > 0) {
    g.transition().duration(dur).attr('transform', `translate(${labelW}, ${topPad})`)
  } else {
    g.attr('transform', `translate(${labelW}, ${topPad})`)
  }

  const bgRects: RenderRect[] = []
  const eventRects: RenderRect[] = []

  for (let row = 0; row < numRows; row++) {
    const rowY = row * (rowContentH + ROW_GAP)
    const rowStart = timeOffset + row * secondsPerRow
    const rowEnd = Math.min(timeOffset + (row + 1) * secondsPerRow, timeOffset + duration)
    const rowPixelW = (rowEnd - rowStart) * pxPerSecond

    if (lanes) {
      laneTypes.forEach((_, laneIdx) => {
        bgRects.push({
          x: 0,
          y: rowY + laneIdx * (LANE_HEIGHT + LANE_GAP),
          width: rowPixelW,
          height: LANE_HEIGHT,
          color: BG_COLOR,
          opacity: 0.2,
          event: null,
          key: `bg-${row}-${laneIdx}`,
          roundedTop: false,
          roundedRight: false,
        })
      })
    } else {
      bgRects.push({
        x: 0,
        y: rowY,
        width: rowPixelW,
        height: ROW_HEIGHT_OVERLAPPING,
        color: BG_COLOR,
        opacity: 0.2,
        event: null,
        key: `bg-${row}`,
        roundedTop: false,
        roundedRight: false,
      })
    }

    const rowEvents = events
      .filter((e) => e.endTime > rowStart && e.startTime < rowEnd)
      .sort(
        (a, b) => EVENT_TYPE_ORDER.indexOf(a.type) - EVENT_TYPE_ORDER.indexOf(b.type),
      )

    for (const event of rowEvents) {
      const clampStart = Math.max(event.startTime, rowStart)
      const clampEnd = Math.min(event.endTime, rowEnd)
      const x = (clampStart - rowStart) * pxPerSecond
      const w = Math.max(MIN_RECT_WIDTH, (clampEnd - clampStart) * pxPerSecond)

      let y: number
      let h: number

      if (lanes) {
        const laneIdx = laneTypes.indexOf(event.type)
        if (laneIdx === -1) {
          continue
        }
        y = rowY + laneIdx * (LANE_HEIGHT + LANE_GAP)
        h = LANE_HEIGHT
      } else {
        h = OVERLAPPING_HEIGHTS[event.type] ?? ROW_HEIGHT_OVERLAPPING
        y = rowY + ROW_HEIGHT_OVERLAPPING - h
      }

      eventRects.push({
        x,
        y,
        width: w,
        height: h,
        color: event.color,
        opacity: 0.88,
        event,
        key: `${event.id}-r${row}`,
        roundedTop: true,
        roundedRight: false,
      })
    }
  }

  drawRects(g, bgRects, eventRects, dur, 'top')
  drawTimeMarkersWrapped(g, timeOffset, duration, pxPerSecond, numRows, secondsPerRow, rowContentH, ROW_GAP)

  // Clickable area above each row (timeline numbers) to seek video
  const wrapHitData: { row: number; rowY: number; rowPixelW: number; timeOffset: number; secondsPerRow: number; pxPerSecond: number }[] = []
  for (let row = 0; row < numRows; row++) {
    const rowY = row * (rowContentH + ROW_GAP)
    const rowStart = timeOffset + row * secondsPerRow
    const rowEnd = Math.min(timeOffset + (row + 1) * secondsPerRow, timeOffset + duration)
    wrapHitData.push({
      row,
      rowY,
      rowPixelW: (rowEnd - rowStart) * pxPerSecond,
      timeOffset,
      secondsPerRow,
      pxPerSecond,
    })
  }
  let axisHitG = svg.select<SVGGElement>('.tl-axis-hit')
  if (axisHitG.empty()) {
    axisHitG = svg.append('g').attr('class', 'tl-axis-hit')
  }
  axisHitG.attr('transform', `translate(${labelW}, ${topPad})`)
  const hitJoin = axisHitG.selectAll<SVGRectElement, (typeof wrapHitData)[0]>('rect').data(wrapHitData, (d) => `row-${d.row}`)
  hitJoin.exit().remove()
  const hitEnter = hitJoin.enter().append('rect').attr('fill', 'transparent').attr('cursor', 'pointer')
  hitEnter.merge(hitJoin)
    .attr('x', 0)
    .attr('y', (d) => d.rowY - 20)
    .attr('width', (d) => d.rowPixelW)
    .attr('height', 20)
    .on('click', function (e: MouseEvent, d: (typeof wrapHitData)[0]) {
      e.stopPropagation()
      const [x] = d3.pointer(e, axisHitG.node())
      const time = d.timeOffset + d.row * d.secondsPerRow + x / d.pxPerSecond
      seekToTimeFromAxis(time)
    })

  playheadLayout = {
    mode: 'wrap', timeOffset, duration, pxPerSecond,
    tx: labelW, ty: topPad,
    secondsPerRow, numRows, rowContentH, rowGap: ROW_GAP,
    contentH: 0, contentW: 0,
  }
}

function renderContinuous(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  events: TimelineEvent[],
  timeOffset: number,
  duration: number,
  availWidth: number,
  animate: boolean,
) {
  svg.selectAll('.tl-axis-hit').remove()
  const lanes = useLanes.value
  const laneTypes = lanes ? getActiveLaneTypes() : []
  const laneCount = lanes ? laneTypes.length : 1
  const labelW = lanes ? LANE_LABEL_WIDTH : 0

  const basePxPerSec = (availWidth - labelW) / duration
  const pxPerSecond = basePxPerSec * zoomLevel.value
  const totalWidth = duration * pxPerSecond

  const contentH = lanes
    ? laneCount * LANE_HEIGHT + Math.max(0, laneCount - 1) * LANE_GAP
    : ROW_HEIGHT_OVERLAPPING

  const axisH = 28
  const svgHeight = axisH + contentH + 10

  const dur = animate ? TRANSITION_MS : 0

  if (dur > 0) {
    svg.transition().duration(dur).attr('width', totalWidth + labelW).attr('height', svgHeight)
  } else {
    svg.attr('width', totalWidth + labelW).attr('height', svgHeight)
  }

  const timeScale = d3.scaleLinear().domain([timeOffset, timeOffset + duration]).range([0, totalWidth])
  const axisG = svg
    .append('g')
    .attr('class', 'tl-axis-group')
    .attr('transform', `translate(${labelW}, ${axisH - 2})`)

  const tickCount = Math.max(4, Math.min(40, Math.floor(totalWidth / 100)))
  const axis = d3
    .axisTop(timeScale)
    .ticks(tickCount)
    .tickFormat((d) => formatTime(d as number))

  axisG
    .call(axis)
    .selectAll('text')
    .attr('font-size', '10px')
    .attr('fill', '#8899a6')

  axisG.selectAll('line').attr('stroke', '#3a4249')
  axisG.select('.domain').attr('stroke', '#3a4249')

  axisG.append('rect')
    .attr('class', 'tl-axis-hit-rect')
    .attr('x', 0)
    .attr('y', -20)
    .attr('width', totalWidth)
    .attr('height', 24)
    .attr('fill', 'transparent')
    .attr('cursor', 'pointer')
    .on('click', function (e: MouseEvent) {
      e.stopPropagation()
      const [x] = d3.pointer(e, axisG.node())
      const time = timeScale.invert(x)
      seekToTimeFromAxis(time)
    })

  if (lanes && laneTypes.length) {
    const labelG = svg.append('g').attr('class', 'tl-labels-group')
    laneTypes.forEach((type, i) => {
      labelG
        .append('text')
        .attr('x', labelW - 8)
        .attr('y', axisH + 4 + i * (LANE_HEIGHT + LANE_GAP) + LANE_HEIGHT / 2 + 4)
        .attr('text-anchor', 'end')
        .attr('font-size', '11px')
        .attr('fill', EVENT_COLORS[type] ?? '#999')
        .attr('font-weight', '400')
        .text(EVENT_TYPE_LABELS[type] ?? type)
    })
  }

  let g = svg.select<SVGGElement>('.tl-data-group')
  if (g.empty()) {
    g = svg.append('g').attr('class', 'tl-data-group').attr('transform', `translate(${labelW}, ${axisH + 4})`)
  } else if (dur > 0) {
    g.transition().duration(dur).attr('transform', `translate(${labelW}, ${axisH + 4})`)
  } else {
    g.attr('transform', `translate(${labelW}, ${axisH + 4})`)
  }

  const bgRects: RenderRect[] = []
  const eventRects: RenderRect[] = []

  if (lanes) {
    laneTypes.forEach((_, laneIdx) => {
      bgRects.push({
        x: 0,
        y: laneIdx * (LANE_HEIGHT + LANE_GAP),
        width: totalWidth,
        height: LANE_HEIGHT,
        color: BG_COLOR,
        opacity: 0.2,
        event: null,
        key: `bg-${laneIdx}`,
        roundedTop: false,
        roundedRight: false,
      })
    })
  } else {
    bgRects.push({
      x: 0,
      y: 0,
      width: totalWidth,
      height: ROW_HEIGHT_OVERLAPPING,
      color: BG_COLOR,
      opacity: 0.2,
      event: null,
      key: 'bg-0',
      roundedTop: false,
      roundedRight: false,
    })
  }

  const sorted = [...events].sort(
    (a, b) => EVENT_TYPE_ORDER.indexOf(a.type) - EVENT_TYPE_ORDER.indexOf(b.type),
  )

  for (const event of sorted) {
    const x = (event.startTime - timeOffset) * pxPerSecond
    const w = Math.max(MIN_RECT_WIDTH, event.duration * pxPerSecond)

    let y: number
    let h: number

    if (lanes) {
      const laneIdx = laneTypes.indexOf(event.type)
      if (laneIdx === -1) {
        continue
      }
      y = laneIdx * (LANE_HEIGHT + LANE_GAP)
      h = LANE_HEIGHT
    } else {
      h = OVERLAPPING_HEIGHTS[event.type] ?? ROW_HEIGHT_OVERLAPPING
      y = ROW_HEIGHT_OVERLAPPING - h
    }

    eventRects.push({
      x,
      y,
      width: w,
      height: h,
      color: event.color,
      opacity: 0.88,
      event,
      key: event.id,
      roundedTop: true,
      roundedRight: false,
    })
  }

  drawRects(g, bgRects, eventRects, dur, 'top')

  playheadLayout = {
    mode: 'continuous-h', timeOffset, duration, pxPerSecond,
    tx: labelW, ty: axisH + 4,
    secondsPerRow: 0, numRows: 0, rowContentH: 0, rowGap: 0,
    contentH, contentW: 0,
  }
}

function renderContinuousVertical(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  events: TimelineEvent[],
  timeOffset: number,
  duration: number,
  _availWidth: number,
  animate: boolean,
) {
  svg.selectAll('.tl-axis-hit').remove()
  const lanes = useLanes.value
  const laneTypes = lanes ? getActiveLaneTypes() : []
  const laneCount = lanes ? laneTypes.length : 1

  const AXIS_WIDTH = 60
  const LABEL_HEIGHT = lanes ? 28 : 0

  const contentW = lanes
    ? laneCount * LANE_HEIGHT * 2 + Math.max(0, laneCount - 1) * LANE_GAP
    : ROW_HEIGHT_OVERLAPPING * 2

  const baseHeight = 600
  const pxPerSecond = (baseHeight / duration) * zoomLevel.value
  const totalHeight = duration * pxPerSecond

  const svgWidth = AXIS_WIDTH + contentW + 16
  const svgHeight = LABEL_HEIGHT + totalHeight + 10

  const dur = animate ? TRANSITION_MS : 0

  if (dur > 0) {
    svg.transition().duration(dur).attr('width', svgWidth).attr('height', svgHeight)
  } else {
    svg.attr('width', svgWidth).attr('height', svgHeight)
  }

  const timeScale = d3.scaleLinear().domain([timeOffset, timeOffset + duration]).range([0, totalHeight])
  const axisG = svg
    .append('g')
    .attr('class', 'tl-axis-group')
    .attr('transform', `translate(${AXIS_WIDTH}, ${LABEL_HEIGHT})`)

  const tickCount = Math.max(4, Math.min(40, Math.floor(totalHeight / 60)))
  const axis = d3
    .axisLeft(timeScale)
    .ticks(tickCount)
    .tickFormat((d) => formatTime(d as number))

  axisG
    .call(axis)
    .selectAll('text')
    .attr('font-size', '10px')
    .attr('fill', '#8899a6')

  axisG.selectAll('line').attr('stroke', '#3a4249')
  axisG.select('.domain').attr('stroke', '#3a4249')

  axisG.append('rect')
    .attr('class', 'tl-axis-hit-rect')
    .attr('x', -AXIS_WIDTH)
    .attr('y', 0)
    .attr('width', AXIS_WIDTH)
    .attr('height', totalHeight)
    .attr('fill', 'transparent')
    .attr('cursor', 'pointer')
    .on('click', function (e: MouseEvent) {
      e.stopPropagation()
      const [, y] = d3.pointer(e, axisG.node())
      const time = timeScale.invert(y)
      seekToTimeFromAxis(time)
    })

  if (lanes && laneTypes.length) {
    const labelG = svg.append('g').attr('class', 'tl-labels-group')
    laneTypes.forEach((type, i) => {
      labelG
        .append('text')
        .attr('x', AXIS_WIDTH + 4 + i * (LANE_HEIGHT * 2 + LANE_GAP) + LANE_HEIGHT * 2 / 2)
        .attr('y', LABEL_HEIGHT - 8)
        .attr('text-anchor', 'middle')
        .attr('font-size', '11px')
        .attr('fill', EVENT_COLORS[type] ?? '#999')
        .attr('font-weight', '400')
        .text(EVENT_TYPE_LABELS[type] ?? type)
    })
  }

  let g = svg.select<SVGGElement>('.tl-data-group')
  if (g.empty()) {
    g = svg.append('g').attr('class', 'tl-data-group').attr('transform', `translate(${AXIS_WIDTH + 4}, ${LABEL_HEIGHT})`)
  } else if (dur > 0) {
    g.transition().duration(dur).attr('transform', `translate(${AXIS_WIDTH + 4}, ${LABEL_HEIGHT})`)
  } else {
    g.attr('transform', `translate(${AXIS_WIDTH + 4}, ${LABEL_HEIGHT})`)
  }

  const bgRects: RenderRect[] = []
  const eventRects: RenderRect[] = []

  if (lanes) {
    laneTypes.forEach((_, laneIdx) => {
      bgRects.push({
        x: laneIdx * (LANE_HEIGHT * 2 + LANE_GAP),
        y: 0,
        width: LANE_HEIGHT * 2,
        height: totalHeight,
        color: BG_COLOR,
        opacity: 0.2,
        event: null,
        key: `bg-${laneIdx}`,
        roundedTop: false,
        roundedRight: false,
      })
    })
  } else {
    bgRects.push({
      x: 0,
      y: 0,
      width: ROW_HEIGHT_OVERLAPPING * 2,
      height: totalHeight,
      color: BG_COLOR,
      opacity: 0.2,
      event: null,
      key: 'bg-0',
      roundedTop: false,
      roundedRight: false,
    })
  }

  const sorted = [...events].sort(
    (a, b) => EVENT_TYPE_ORDER.indexOf(a.type) - EVENT_TYPE_ORDER.indexOf(b.type),
  )

  for (const event of sorted) {
    const y = (event.startTime - timeOffset) * pxPerSecond
    const h = Math.max(MIN_RECT_WIDTH, event.duration * pxPerSecond)

    let x: number
    let w: number

    if (lanes) {
      const laneIdx = laneTypes.indexOf(event.type)
      if (laneIdx === -1) {
        continue
      }
      x = laneIdx * (LANE_HEIGHT * 2 + LANE_GAP)
      w = LANE_HEIGHT * 2
    } else {
      w = (OVERLAPPING_HEIGHTS[event.type] ?? ROW_HEIGHT_OVERLAPPING) * 2
      x = 0
    }

    eventRects.push({
      x,
      y,
      width: w,
      height: h,
      color: event.color,
      opacity: 0.88,
      event,
      key: event.id,
      roundedTop: false,
      roundedRight: true,
    })
  }

  drawRects(g, bgRects, eventRects, dur, 'right')

  playheadLayout = {
    mode: 'continuous-v', timeOffset, duration, pxPerSecond,
    tx: AXIS_WIDTH + 4, ty: LABEL_HEIGHT,
    secondsPerRow: 0, numRows: 0, rowContentH: 0, rowGap: 0,
    contentH: 0, contentW,
  }
}

function roundedTopRectPath(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, w, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w}V${y + h}Z`
}

function roundedRightRectPath(x: number, y: number, w: number, h: number, r: number): string {
  r = Math.min(r, w, h / 2)
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}H${x}Z`
}

function drawRects(
  g: d3.Selection<SVGGElement, unknown, null, undefined>,
  bgRects: RenderRect[],
  eventRects: RenderRect[],
  duration: number = TRANSITION_MS,
  pathMode: 'top' | 'right' = 'top',
) {
  function eventPathD(d: RenderRect): string {
    const useRadius = d.roundedTop || d.roundedRight
    if (pathMode === 'right') {
      const r = useRadius ? Math.min(OVERLAPPING_BORDER_RADIUS, d.width, d.height / 2) : 0
      return roundedRightRectPath(d.x, d.y, d.width, d.height, r)
    }
    const r = useRadius ? Math.min(OVERLAPPING_BORDER_RADIUS, d.width / 2, d.height) : 0
    return roundedTopRectPath(d.x, d.y, d.width, d.height, r)
  }

  // Use separate sub-groups to guarantee z-order: bg always below events,
  // regardless of d3 data-join enter/exit append order.
  let bgLayer = g.select<SVGGElement>('.tl-bg-layer')
  if (bgLayer.empty()) {
    bgLayer = g.append('g').attr('class', 'tl-bg-layer')
  }

  let evtLayer = g.select<SVGGElement>('.tl-evt-layer')
  if (evtLayer.empty()) {
    evtLayer = g.append('g').attr('class', 'tl-evt-layer')
  }

  // Background rects with enter/update/exit transitions
  const bgJoin = bgLayer.selectAll<SVGRectElement, RenderRect>('.tl-bg')
    .data(bgRects, (d) => d.key)

  bgJoin.exit()
    .transition().duration(duration)
    .attr('fill-opacity', 0)
    .remove()

  const bgEnter = bgJoin.enter().append('rect')
    .attr('class', 'tl-bg')
    .attr('x', d => d.x)
    .attr('y', d => d.y)
    .attr('width', d => d.width)
    .attr('height', d => d.height)
    .attr('fill', d => d.color)
    .attr('fill-opacity', (d) => duration > 0 ? 0 : d.opacity)
    .attr('rx', 0)
    .attr('cursor', 'default')

  const bgMerge = bgEnter.merge(bgJoin)

  bgMerge.transition().duration(duration)
    .attr('x', d => d.x)
    .attr('y', d => d.y)
    .attr('width', d => d.width)
    .attr('height', d => d.height)
    .attr('fill-opacity', d => d.opacity)

  bgMerge.on('click', function (e: MouseEvent) {
    e.stopPropagation()
    clearSelection()
  })

  // Event rects with enter/update/exit transitions
  const evtJoin = evtLayer.selectAll<SVGPathElement, RenderRect>('.tl-event')
    .data(eventRects, (d) => d.key)

  evtJoin.exit()
    .transition().duration(duration)
    .attr('opacity', 0)
    .remove()

  const evtEnter = evtJoin.enter().append('path')
    .attr('class', 'tl-event')
    .attr('d', d => eventPathD(d))
    .attr('fill', d => d.color)
    .attr('opacity', (d) => duration > 0 ? 0 : d.opacity)
    .attr('cursor', 'pointer')
    .attr('stroke', d => d3.color(d.color)?.darker(0.8)?.formatHex() ?? d.color)
    .attr('stroke-width', 1)
    .attr('stroke-opacity', 0.5)

  const evtMerge = evtEnter.merge(evtJoin)

  evtMerge.transition().duration(duration)
    .attr('d', d => eventPathD(d))
    .attr('fill', d => d.color)
    .attr('opacity', d => d.opacity)

  evtMerge
    .attr('stroke', (d) => {
      if (d.event && selectedEvent.value?.id === d.event.id) {
        return SELECTED_STROKE
      }
      return d3.color(d.color)?.darker(0.8)?.formatHex() ?? d.color
    })
    .attr('stroke-width', (d) =>
      d.event && selectedEvent.value?.id === d.event.id ? SELECTED_STROKE_WIDTH : 1,
    )
    .attr('stroke-opacity', (d) =>
      d.event && selectedEvent.value?.id === d.event.id ? 1 : 0.5,
    )
    .on('mouseenter', function (_e: MouseEvent, d: RenderRect) {
      if (!d.event) {
        return
      }
      hoveredEvent.value = d.event
      d3.select(this).attr('opacity', Math.min(1, d.opacity + 0.25))
    })
    .on('mousemove', function (e: MouseEvent) {
      const OFFSET = 14
      const TIP_W = 260
      const TIP_H = 260
      let x = e.clientX + OFFSET
      let y = e.clientY + OFFSET
      if (x + TIP_W > window.innerWidth) {
        x = e.clientX - TIP_W - OFFSET
      }
      if (y + TIP_H > window.innerHeight) {
        y = e.clientY - TIP_H
      }
      tooltipPos.value = { x: Math.max(4, x), y: Math.max(4, y) }
    })
    .on('mouseleave', function (_e: MouseEvent, d: RenderRect) {
      hoveredEvent.value = null
      d3.select(this).attr('opacity', d.opacity)
    })
    .on('click', function (e: MouseEvent, d: RenderRect) {
      e.stopPropagation()
      if (!d.event) {
        return
      }
      selectedEvent.value = d.event
      resetTimeRange()
      updateSelectionHighlight()
    })
}

function clearSelection() {
  if (!selectedEvent.value) {
    return
  }
  selectedEvent.value = null
  updateSelectionHighlight()
}

function updateSelectionHighlight() {
  if (!svgEl.value) {
    return
  }
  d3.select(svgEl.value)
    .selectAll<SVGPathElement, RenderRect>('.tl-event')
    .attr('stroke', (d) => {
      if (d.event && selectedEvent.value?.id === d.event.id) {
        return SELECTED_STROKE
      }
      return d3.color(d.color)?.darker(0.8)?.formatHex() ?? d.color
    })
    .attr('stroke-width', (d) =>
      d.event && selectedEvent.value?.id === d.event.id ? SELECTED_STROKE_WIDTH : 1,
    )
    .attr('stroke-opacity', (d) =>
      d.event && selectedEvent.value?.id === d.event.id ? 1 : 0.5,
    )
}

// ── Playhead ─────────────────────────────────

const PLAYHEAD_COLOR = '#fff'

function updatePlayhead() {
  if (!svgEl.value || !playheadLayout) {
    return
  }
  const svg = d3.select(svgEl.value)

  let phGroup = svg.select<SVGGElement>('.tl-playhead')
  if (phGroup.empty()) {
    phGroup = svg.append('g').attr('class', 'tl-playhead').attr('pointer-events', 'none')
    phGroup.append('line').attr('class', 'tl-playhead-line')
  }
  // Keep on top of all other SVG content
  svg.node()!.appendChild(phGroup.node()!)

  const line = phGroup.select<SVGLineElement>('.tl-playhead-line')
  const t = videoCurrentTime.value
  const L = playheadLayout
  const elapsed = t - L.timeOffset

  if (elapsed < 0 || elapsed > L.duration) {
    line.attr('visibility', 'hidden')
    return
  }

  line
    .attr('visibility', 'visible')
    .attr('stroke', PLAYHEAD_COLOR)
    .attr('stroke-width', 2)

  phGroup.attr('transform', `translate(${L.tx}, ${L.ty})`)

  if (L.mode === 'wrap') {
    const row = Math.min(Math.floor(elapsed / L.secondsPerRow), L.numRows - 1)
    const rowStart = row * L.secondsPerRow
    const x = (elapsed - rowStart) * L.pxPerSecond
    const rowY = row * (L.rowContentH + L.rowGap)
    line.attr('x1', x).attr('y1', rowY).attr('x2', x).attr('y2', rowY + L.rowContentH)
  } else if (L.mode === 'continuous-h') {
    const x = elapsed * L.pxPerSecond
    line.attr('x1', x).attr('y1', 0).attr('x2', x).attr('y2', L.contentH)
  } else {
    const y = elapsed * L.pxPerSecond
    line.attr('x1', 0).attr('y1', y).attr('x2', L.contentW).attr('y2', y)
  }
}

// ── Overview Graph ───────────────────────────

let overviewXScale: d3.ScaleLinear<number, number> | null = null
let overviewResizeObserver: ResizeObserver | null = null

function setupOverviewResizeObserver() {
  if (!overviewContainer.value) {
    return
  }
  overviewResizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      overviewWidth.value = entry.contentRect.width
    }
  })
  overviewResizeObserver.observe(overviewContainer.value)
}

function renderOverview() {
  if (!overviewSvgEl.value || overviewWidth.value <= 0 || totalDuration.value <= 1) {
    return
  }

  const svg = d3.select(overviewSvgEl.value)
  svg.selectAll('*').remove()

  const width = overviewWidth.value
  const height = OVERVIEW_HEIGHT
  const pad = OVERVIEW_PAD
  const drawW = width - pad.left - pad.right
  const drawH = height - pad.top - pad.bottom

  svg.attr('width', width).attr('height', height)

  const xScale = d3.scaleLinear().domain([0, totalDuration.value]).range([pad.left, pad.left + drawW])
  overviewXScale = xScale

  const typeToY = new Map(EVENT_TYPE_ORDER.map((t, i) => [t, pad.top + i * (BANDH + OVERVIEW_BAND_GAP)]))

  const bgG = svg.append('g')
  for (const [, y] of typeToY.entries()) {
    bgG.append('rect')
      .attr('x', pad.left)
      .attr('y', y)
      .attr('width', drawW)
      .attr('height', BANDH)
      .attr('fill', BG_COLOR)
      .attr('opacity', 0.25)
  }

  const evG = svg.append('g')
  const lineH = Math.max(2, BANDH * 0.5)

  for (const event of allEvents.value) {
    const yBase = typeToY.get(event.type)
    if (yBase === undefined) {
      continue
    }
    evG.append('rect')
      .attr('x', xScale(event.startTime))
      .attr('y', yBase + (BANDH - lineH) / 2)
      .attr('width', Math.max(1, xScale(event.endTime) - xScale(event.startTime)))
      .attr('height', lineH)
      .attr('fill', FG_COLOR)
      .attr('opacity', 0.75)
  }

  const selG = svg.append('g').attr('class', 'ov-selection')

  selG.append('rect')
    .attr('class', 'ov-shade-left')
    .attr('y', pad.top)
    .attr('height', drawH)
    .attr('fill', 'rgba(0,0,0,0.5)')
    .attr('pointer-events', 'none')

  selG.append('rect')
    .attr('class', 'ov-shade-right')
    .attr('y', pad.top)
    .attr('height', drawH)
    .attr('fill', 'rgba(0,0,0,0.5)')
    .attr('pointer-events', 'none')

  const handleLineW = 2
  const handleKnobSize = 8
  const handleHitW = 14
  const fullH = height

  const startHandleG = selG.append('g').attr('class', 'ov-handle-group ov-handle-start')
  startHandleG.append('rect')
    .attr('x', -handleHitW / 2).attr('y', 0)
    .attr('width', handleHitW).attr('height', fullH)
    .attr('fill', 'transparent').attr('cursor', 'ew-resize')
  startHandleG.append('rect')
    .attr('x', -handleLineW / 2).attr('y', 0)
    .attr('width', handleLineW).attr('height', fullH - pad.bottom)
    .attr('fill', '#3498db').attr('pointer-events', 'none')
  startHandleG.append('rect')
    .attr('x', 0).attr('y', 0)
    .attr('width', handleKnobSize).attr('height', handleKnobSize)
    .attr('fill', '#3498db').attr('rx', 1).attr('pointer-events', 'none')

  const endHandleG = selG.append('g').attr('class', 'ov-handle-group ov-handle-end')
  endHandleG.append('rect')
    .attr('x', -handleHitW / 2).attr('y', 0)
    .attr('width', handleHitW).attr('height', fullH)
    .attr('fill', 'transparent').attr('cursor', 'ew-resize')
  endHandleG.append('rect')
    .attr('x', -handleLineW / 2).attr('y', 0)
    .attr('width', handleLineW).attr('height', fullH - pad.bottom)
    .attr('fill', '#3498db').attr('pointer-events', 'none')
  endHandleG.append('rect')
    .attr('x', -handleKnobSize).attr('y', 0)
    .attr('width', handleKnobSize).attr('height', handleKnobSize)
    .attr('fill', '#3498db').attr('rx', 1).attr('pointer-events', 'none')

  updateOverviewSelection()

  const minGap = totalDuration.value * 0.005
  const svgNode = svg.node()!

  startHandleG.call(
    d3.drag<SVGGElement, unknown>()
      .on('start', () => {
        if (selectedEvent.value) {
          selectedEvent.value = null
          updateSelectionHighlight()
        }
      })
      .on('drag', (event) => {
        const [mx] = d3.pointer(event, svgNode)
        const t = xScale.invert(mx)
        timeRangeStart.value = Math.max(0, Math.min(timeRangeEnd.value - minGap, t))
        updateOverviewSelection()
      }),
  )

  endHandleG.call(
    d3.drag<SVGGElement, unknown>()
      .on('start', () => {
        if (selectedEvent.value) {
          selectedEvent.value = null
          updateSelectionHighlight()
        }
      })
      .on('drag', (event) => {
        const [mx] = d3.pointer(event, svgNode)
        const t = xScale.invert(mx)
        timeRangeEnd.value = Math.max(timeRangeStart.value + minGap, Math.min(totalDuration.value, t))
        updateOverviewSelection()
      }),
  )

  const axisG = svg.append('g')
    .attr('transform', `translate(0, ${pad.top + drawH})`)
  const tickCount = Math.max(3, Math.min(10, Math.floor(drawW / 80)))
  const axis = d3.axisBottom(xScale).ticks(tickCount).tickFormat((d) => formatTime(d as number))
  axisG.call(axis)
    .selectAll('text').attr('font-size', '9px').attr('fill', '#8899a6')
  axisG.selectAll('line').attr('stroke', '#3a4249')
  axisG.select('.domain').attr('stroke', '#3a4249')
}

function updateOverviewSelection() {
  if (!overviewSvgEl.value || !overviewXScale) {
    return
  }

  const svg = d3.select(overviewSvgEl.value)
  const xScale = overviewXScale
  const pad = OVERVIEW_PAD
  const drawW = overviewWidth.value - pad.left - pad.right

  const startX = xScale(timeRangeStart.value)
  const endX = xScale(timeRangeEnd.value)

  svg.select('.ov-shade-left')
    .attr('x', pad.left)
    .attr('width', Math.max(0, startX - pad.left))

  svg.select('.ov-shade-right')
    .attr('x', endX)
    .attr('width', Math.max(0, pad.left + drawW - endX))

  svg.select('.ov-handle-start')
    .attr('transform', `translate(${startX}, 0)`)

  svg.select('.ov-handle-end')
    .attr('transform', `translate(${endX}, 0)`)
}

function resetTimeRange() {
  timeRangeStart.value = 0
  timeRangeEnd.value = totalDuration.value
  updateOverviewSelection()
}

// ── Resize Observer ──────────────────────────

let resizeObserver: ResizeObserver | null = null
let stickyResizeObserver: ResizeObserver | null = null

function setupResizeObserver() {
  if (!vizContainer.value) {
    return
  }
  resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      containerWidth.value = entry.contentRect.width
    }
  })
  resizeObserver.observe(vizContainer.value)
}

function setupStickyResizeObserver() {
  if (!stickyContainerEl.value) {
    return
  }
  stickyResizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      stickyContainerHeight.value = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.getBoundingClientRect().height
    }
  })
  stickyResizeObserver.observe(stickyContainerEl.value)
}

// ── Lifecycle ────────────────────────────────

onMounted(async () => {
  const id = route.params.id as string
  await store.fetchTranscriptionById(id)
  timeRangeEnd.value = totalDuration.value
  await nextTick()
  setupResizeObserver()
  setupOverviewResizeObserver()
  setupStickyResizeObserver()
})

// Auto-select event from query params (navigated from search results)
if (route.query.selectType && route.query.selectStart) {
  const qType = route.query.selectType as string
  const qStart = parseFloat(route.query.selectStart as string)
  if (!isNaN(qStart)) {
    const stopWatch = watch(allEvents, (events) => {
      if (events.length === 0) {
        return
      }
      const match = events.find(
        (e) => e.type === qType && Math.abs(e.startTime - qStart) < 0.5,
      )
      if (match) {
        selectedEvent.value = match
        eventsScope.value = 'selected'
        nextTick(() => updateSelectionHighlight())
      }
      stopWatch()
    }, { immediate: true })
  }
}

onUnmounted(() => {
  resizeObserver?.disconnect()
  overviewResizeObserver?.disconnect()
  stickyResizeObserver?.disconnect()
  store.clearCurrentTranscription()
})

// ── Watchers ─────────────────────────────────

watch(containerWidth, () => {
  if (containerWidth.value > 0) {
    renderTimeline(false)
  }
})

watch(zoomLevel, () => {
  nextTick(() => renderTimeline(false))
})

watch([displayedEvents, viewStart, viewDuration, layoutMode, useLanes, continuousOrientation], () => {
  nextTick(renderTimeline)
})

watch([layoutMode, continuousOrientation, useLanes, zoomLevel, activeFilters], saveLayoutPrefs)

watch(overviewWidth, () => {
  if (overviewWidth.value > 0) {
    renderOverview()
  }
})

watch(totalDuration, (val) => {
  if (timeRangeEnd.value === 0 || timeRangeEnd.value > val) {
    timeRangeEnd.value = val
  }
  nextTick(renderOverview)
})

watch(allEvents, () => {
  nextTick(renderOverview)
})

watch(hasAnySelection, (has) => {
  if (!has) {
    eventsScope.value = 'all'
  }
})
</script>

<style scoped lang="scss">
@import '../styles/main.scss';
.transcription-timeline {
  padding: 0 0 3rem;
}

.tl-sticky-container {
  position: sticky;
  top: 0;
  z-index: 100;
  background-color: $background-color;
  padding-bottom: 0.5rem;
}

/* ── Header ─────────────────────────────── */

.tl-header {
  display: grid;
  grid-template-columns: 0.5fr 1fr;
  gap: 1.25rem;
  align-items: start;
  margin-bottom: 1.25rem;
}

.tl-header__info {
  min-width: 0;

  h1 {
    font-size: 1.1rem;
    margin: 0;
    line-height: 1.3;
  }
}

.tl-header__overview {
  min-width: 0;

  svg {
    display: block;
    width: 100%;
    background: #1d232a;
  }
}

.tl-overview-bar {
  display: flex;
  height: 30px;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.35rem;
}

.tl-uppercase-title-small {
  font-size: 0.8rem;
  font-weight: 500;
  color: $text-color;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin-right: 0.5rem;
}

.small-text {
  font-size: 0.7rem;
  color: #8899a6;
}

.tl-overview-range {
  font-size: 0.8rem;
  color: #a0aab4;
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.tl-overview-reset {
  padding: 0.1rem 0.4rem;
  border: 1px solid #3a4249;
  background: #2c3e50;
  color: #a0aab4;
  font-size: 0.75rem;
  border-radius: 3px;
  cursor: pointer;

  &:hover {
    color: white;
    border-color: #5f5f5f;
  }
}

.tl-back {
  display: inline-block;
  color: #3498db;
  text-decoration: none;
  font-size: 0.9rem;
  margin-bottom: 0.5rem;
  margin-top: 0.5rem;

  &:hover {
    text-decoration: underline;
  }
}

.tl-subtitle {
  margin-top: 0.25rem;
  color: #8899a6;
  font-size: 0.95rem;
}

/* ── Body: viz + preview ────────────────── */

.tl-body {
  display: flex;
  gap: 1.25rem;
  align-items: flex-start;
}

.tl-viz-scroll {
  flex: 1;
  min-width: 0;

  &--horizontal {
    overflow-x: auto;
    overflow-y: hidden;
    border: 1px solid #3a4249;
    border-radius: 6px;
    background: #1d232a;
  }

  &--vertical {
    overflow-x: hidden;
    overflow-y: auto;
    max-height: 80vh;
    border: 1px solid #3a4249;
    border-radius: 6px;
    background: #1d232a;
  }
}

.tl-viz {
  min-height: 100px;
}

.tl-preview {
  width: 280px;
  min-width: 280px;
  position: sticky;
  overflow-y: auto;
}

/* ── Responsive ─────────────────────────── */

@media (max-width: 1200px) {
  .tl-header {
    grid-template-columns: 180px 1fr;
  }
}

@media (max-width: 900px) {
  .tl-header {
    grid-template-columns: 1fr;
  }

  .tl-body {
    flex-direction: column;
  }

  .tl-preview {
    width: 100%;
    min-width: unset;
    position: static;
  }
}
</style>
