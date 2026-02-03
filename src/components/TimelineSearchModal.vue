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
    <div v-if="open" class="tsm-backdrop" @click.self="$emit('close')">
      <div class="tsm-modal">
        <!-- Header -->
        <div class="tsm-header">
          <h2 class="tsm-title">Visual Search</h2>
          <button type="button" class="tsm-close" @click="$emit('close')">
            <i class="pi pi-times"></i>
          </button>
        </div>

        <!-- Body -->
        <div class="tsm-body">
          <!-- Player with region overlay -->
          <div class="tsm-player-wrapper" ref="playerWrapperEl">
            <media-player
              ref="playerEl"
              :src="'/media/videos/' + mediaUrl"
              view-type="video"
              playsinline
              preload="metadata"
              :clip-start-time="clipStart"
              :clip-end-time="clipEnd"
              class="tsm-player"
              @loaded-metadata="onLoadedMetadata"
            >
              <media-provider></media-provider>
              <media-video-layout></media-video-layout>
            </media-player>

            <!-- Region selection overlay -->
            <div
              v-if="regionMode"
              class="tsm-region-overlay"
              ref="regionOverlayEl"
              @mousedown="onOverlayMouseDown"
            >
              <div
                class="tsm-region-box"
                :style="regionStyle"
                @mousedown.stop="onBoxMouseDown"
              >
                <div class="tsm-region-handle tsm-region-handle--nw" @mousedown.stop="onHandleMouseDown($event, 'nw')"></div>
                <div class="tsm-region-handle tsm-region-handle--ne" @mousedown.stop="onHandleMouseDown($event, 'ne')"></div>
                <div class="tsm-region-handle tsm-region-handle--sw" @mousedown.stop="onHandleMouseDown($event, 'sw')"></div>
                <div class="tsm-region-handle tsm-region-handle--se" @mousedown.stop="onHandleMouseDown($event, 'se')"></div>
                <div class="tsm-region-handle tsm-region-handle--n" @mousedown.stop="onHandleMouseDown($event, 'n')"></div>
                <div class="tsm-region-handle tsm-region-handle--s" @mousedown.stop="onHandleMouseDown($event, 's')"></div>
                <div class="tsm-region-handle tsm-region-handle--w" @mousedown.stop="onHandleMouseDown($event, 'w')"></div>
                <div class="tsm-region-handle tsm-region-handle--e" @mousedown.stop="onHandleMouseDown($event, 'e')"></div>
              </div>
            </div>
          </div>

          <!-- Controls -->
          <div class="tsm-controls">
            <div class="tsm-controls__row">
              <button
                class="app-btn tsm-region-toggle"
                :class="{ 'app-btn--active': regionMode }"
                @click="toggleRegionMode"
              >
                {{ regionMode ? 'Clear Region' : 'Select Region' }}
              </button>
              <span v-if="regionMode" class="tsm-region-hint ms-2">
                Drag to reposition, drag handles to resize
              </span>
            </div>

            <div class="tsm-controls__row tsm-search-row">
              <span class="tsm-search-label">Search:</span>
              <button
                class="app-btn app-btn--active tsm-search-btn"
                :disabled="searching"
                @click="doSearch('similarity')"
              >
                <i v-if="searching" class="pi pi-spin pi-spinner"></i>
                <i v-else class="pi pi-search"></i>
                Similar
              </button>
              <button
                class="app-btn tsm-search-btn"
                :disabled="searching"
                @click="doSearch('face')"
              >
                <i class="pi pi-user"></i>
                Face
              </button>
              <button
                class="app-btn tsm-search-btn"
                :disabled="searching"
                @click="doSearch('object')"
              >
                <i class="pi pi-box"></i>
                Object
              </button>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="tsm-footer">
          <button type="button" class="app-btn" @click="$emit('close')">Close</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useWiseSearchStore } from '../stores/wiseSearch'
import { formatTime } from '../utils/time'

import 'vidstack/player/styles/default/theme.css'
import 'vidstack/player/styles/default/layouts/video.css'
import 'vidstack/player'
import 'vidstack/player/layouts'
import 'vidstack/player/ui'
import type { MediaPlayerElement } from 'vidstack/elements'

const props = defineProps<{
  open: boolean
  mediaUrl: string
  transcriptionTitle: string | undefined
  clipStart: number | undefined
  clipEnd: number | undefined
  initialTime: number
}>()

const emit = defineEmits<{
  close: []
}>()

const router = useRouter()
const wiseStore = useWiseSearchStore()

const playerEl = ref<MediaPlayerElement | null>(null)
const playerWrapperEl = ref<HTMLElement | null>(null)
const regionOverlayEl = ref<HTMLElement | null>(null)
const searching = ref(false)

// ── Region selection state ───────────────────

const regionMode = ref(false)
const region = ref({ x: 25, y: 25, w: 50, h: 50 })

const regionStyle = computed(() => ({
  left: `${region.value.x}%`,
  top: `${region.value.y}%`,
  width: `${region.value.w}%`,
  height: `${region.value.h}%`,
}))

function toggleRegionMode() {
  regionMode.value = !regionMode.value
  if (regionMode.value) {
    region.value = { x: 25, y: 25, w: 50, h: 50 }
    playerEl.value?.pause()
  }
}

// ── Drag logic ───────────────────────────────

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e'

let dragMode: DragMode | null = null
let dragStartMouse = { x: 0, y: 0 }
let dragStartRegion = { x: 0, y: 0, w: 0, h: 0 }

function getOverlayRect(): DOMRect | null {
  return regionOverlayEl.value?.getBoundingClientRect() ?? null
}

function toPercent(px: number, total: number): number {
  return (px / total) * 100
}

function clampRegion(r: typeof region.value) {
  const MIN = 5
  r.w = Math.max(MIN, Math.min(100, r.w))
  r.h = Math.max(MIN, Math.min(100, r.h))
  r.x = Math.max(0, Math.min(100 - r.w, r.x))
  r.y = Math.max(0, Math.min(100 - r.h, r.y))
  return r
}

function onOverlayMouseDown(e: MouseEvent) {
  const rect = getOverlayRect()
  if (!rect) {
    return
  }
  const x = toPercent(e.clientX - rect.left, rect.width)
  const y = toPercent(e.clientY - rect.top, rect.height)
  region.value = clampRegion({ x: x - 25, y: y - 25, w: 50, h: 50 })
  startDrag(e, 'move')
}

function onBoxMouseDown(e: MouseEvent) {
  startDrag(e, 'move')
}

function onHandleMouseDown(e: MouseEvent, mode: DragMode) {
  startDrag(e, mode)
}

function startDrag(e: MouseEvent, mode: DragMode) {
  dragMode = mode
  dragStartMouse = { x: e.clientX, y: e.clientY }
  dragStartRegion = { ...region.value }
  window.addEventListener('mousemove', onDragMove)
  window.addEventListener('mouseup', onDragEnd)
}

function onDragMove(e: MouseEvent) {
  if (!dragMode) {
    return
  }
  const rect = getOverlayRect()
  if (!rect) {
    return
  }

  const dx = toPercent(e.clientX - dragStartMouse.x, rect.width)
  const dy = toPercent(e.clientY - dragStartMouse.y, rect.height)
  const s = { ...dragStartRegion }
  const r = { ...s }

  if (dragMode === 'move') {
    r.x = s.x + dx
    r.y = s.y + dy
  } else {
    if (dragMode.includes('w')) { r.x = s.x + dx; r.w = s.w - dx }
    if (dragMode.includes('e')) { r.w = s.w + dx }
    if (dragMode.includes('n')) { r.y = s.y + dy; r.h = s.h - dy }
    if (dragMode.includes('s')) { r.h = s.h + dy }
  }

  region.value = clampRegion(r)
}

function onDragEnd() {
  dragMode = null
  window.removeEventListener('mousemove', onDragMove)
  window.removeEventListener('mouseup', onDragEnd)
}

onUnmounted(() => {
  window.removeEventListener('mousemove', onDragMove)
  window.removeEventListener('mouseup', onDragEnd)
})

// ── Player lifecycle ─────────────────────────

function onLoadedMetadata() {
  if (!playerEl.value) {
    return
  }
  const offset = props.initialTime - (props.clipStart ?? 0)
  playerEl.value.currentTime = Math.max(0, offset)
}

watch(() => props.open, (isOpen) => {
  if (isOpen) {
    regionMode.value = false
    nextTick(() => {
      document.body.style.overflow = 'hidden'
    })
  } else {
    document.body.style.overflow = ''
  }
})

// ── Frame capture ────────────────────────────

function getVideoElement(): HTMLVideoElement | null {
  return playerEl.value?.querySelector('video') ?? null
}

async function captureBlob(): Promise<Blob | null> {
  const video = getVideoElement()
  if (!video || video.readyState < 2) {
    return null
  }

  const vw = video.videoWidth
  const vh = video.videoHeight
  if (!vw || !vh) {
    return null
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!

  if (regionMode.value) {
    const sx = Math.round((region.value.x / 100) * vw)
    const sy = Math.round((region.value.y / 100) * vh)
    const sw = Math.round((region.value.w / 100) * vw)
    const sh = Math.round((region.value.h / 100) * vh)
    canvas.width = sw
    canvas.height = sh
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh)
  } else {
    canvas.width = vw
    canvas.height = vh
    ctx.drawImage(video, 0, 0)
  }

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92)
  })
}

// ── WISE search ──────────────────────────────

const WISE_EXTRACTORS: Record<string, string> = {
  similarity: 'mlfoundations/open_clip/ViT-L-16-SigLIP2-512/webli',
  face: 'deepinsight/insightface/buffalo_l/_unknown',
  object: 'transformers/owlv2/google/owlv2-large-patch14-ensemble',
}

async function doSearch(mode: 'similarity' | 'face' | 'object') {
  searching.value = true
  try {
    playerEl.value?.pause()
    const blob = await captureBlob()
    if (!blob) {
      return
    }

    const absoluteTime = (props.clipStart ?? 0) + (playerEl.value?.currentTime ?? 0)
    const suffix = regionMode.value ? '-region' : ''
    const file = new File([blob], `frame-${absoluteTime.toFixed(1)}s${suffix}.jpg`, { type: 'image/jpeg' })

    wiseStore.clearQueries()
    wiseStore.setViewModality('Video')
    wiseStore.setFeatureExtractor(WISE_EXTRACTORS[mode]!)
    wiseStore.addQuery({
      id: crypto.randomUUID(),
      type: 'IMAGE_FILE',
      displayText: `Frame from ${props.transcriptionTitle ?? 'video'} at ${formatTime(absoluteTime)}`,
      value: file,
    })

    emit('close')
    router.push('/recordings')
  } catch (e: any) {
    console.error('Visual search failed:', e)
  } finally {
    searching.value = false
  }
}
</script>

<style scoped lang="scss">
@use '../styles/variables' as v;

.tsm-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}

.tsm-modal {
  background: v.$surface-color;
  border: 1px solid v.$border-color;
  border-radius: 12px;
  width: 90vw;
  max-width: 900px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.tsm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid v.$border-color;
  flex-shrink: 0;
}

.tsm-title {
  font-size: 1rem;
  color: v.$text-color;
  margin: 0;
}

.tsm-close {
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

.tsm-body {
  flex: 1;
  overflow-y: auto;
  padding: 1.25rem;
}

.tsm-player-wrapper {
  position: relative;
  width: 100%;
  background: #000;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 1rem;
}

.tsm-player {
  width: 100%;
  display: block;

  --video-brand: #{v.$primary-color};
  --video-focus-ring-color: #{v.$primary-color};
  --video-border-radius: 0;
}

.tsm-region-overlay {
  position: absolute;
  inset: 0;
  cursor: crosshair;
  z-index: 10;
}

.tsm-region-box {
  position: absolute;
  border: 2px solid v.$primary-color;
  background: rgba(v.$primary-color, 0.08);
  cursor: move;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.45);
}

.tsm-region-handle {
  position: absolute;
  width: 12px;
  height: 12px;
  background: v.$primary-color;
  border: 2px solid #fff;
  border-radius: 2px;

  &--nw { top: -6px; left: -6px; cursor: nw-resize; }
  &--ne { top: -6px; right: -6px; cursor: ne-resize; }
  &--sw { bottom: -6px; left: -6px; cursor: sw-resize; }
  &--se { bottom: -6px; right: -6px; cursor: se-resize; }
  &--n  { top: -6px; left: 50%; margin-left: -6px; cursor: n-resize; }
  &--s  { bottom: -6px; left: 50%; margin-left: -6px; cursor: s-resize; }
  &--w  { top: 50%; left: -6px; margin-top: -6px; cursor: w-resize; }
  &--e  { top: 50%; right: -6px; margin-top: -6px; cursor: e-resize; }
}

.tsm-controls {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.tsm-controls__row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.tsm-region-toggle {
  gap: 0.35rem;

  i {
    font-size: 0.8rem;
  }
}

.tsm-region-hint {
  font-size: 0.75rem;
  color: v.$text-muted;
  font-style: italic;
}

.tsm-search-row {
  padding-top: 0.75rem;
  border-top: 1px solid v.$border-color;
}

.tsm-search-label {
  font-weight: 600;
  font-size: 0.85rem;
  color: v.$text-secondary;
  margin-right: 0.25rem;
}

.tsm-search-btn {
  gap: 0.3rem;
  font-size: 0.85rem !important;

  i {
    font-size: 0.8rem;
  }
}

.tsm-footer {
  display: flex;
  justify-content: flex-end;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid v.$border-color;
  flex-shrink: 0;
}
</style>
