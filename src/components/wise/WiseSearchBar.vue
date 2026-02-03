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
  <div class="wise-search-bar">
    <!-- Search target selector -->
    <div class="wise-search-bar__controls">
      <div class="wise-search-bar__target-select">
        <label>Search by:</label>
        <select
          :value="currentTargetValue"
          @change="handleTargetChange"
          class="wise-select"
        >
          <optgroup
            v-for="group in store.availableSearchTargets"
            :key="group.modality"
            :label="group.label"
          >
            <option
              v-for="ext in group.extractors"
              :key="ext.id"
              :value="`${group.modality}:${ext.id}`"
            >
              {{ ext.label }}
            </option>
          </optgroup>
        </select>
      </div>
    </div>

    <!-- Hover zone: input + dropdown -->
    <div
      ref="hoverZone"
      class="wise-search-bar__hover-zone"
      @mouseenter="showDropdown"
      @mouseleave="scheduleHide"
    >
      <!-- Main search input row -->
      <form class="wise-search-bar__form" @submit.prevent="handleSubmit">
        <div class="wise-search-bar__input-wrapper">
          <!-- Query tags -->
          <div v-if="store.queries.length > 0" class="wise-search-bar__tags">
            <span
              v-for="query in store.queries"
              :key="query.id"
              class="wise-tag"
              :class="tagClass(query)"
            >
              <span class="wise-tag__icon" v-if="query.type === 'IMAGE_FILE'">
                <i class="pi pi-image"></i>
              </span>
              <span class="wise-tag__icon" v-else-if="query.type === 'AUDIO_FILE'">
                <i class="pi pi-volume-up"></i>
              </span>
              <span class="wise-tag__icon" v-else-if="query.type === 'INTERNAL_IMAGE'">
                <i class="pi pi-search"></i>
              </span>
              <span class="wise-tag__label">{{ query.displayText || query.value }}</span>
              <button
                type="button"
                class="wise-tag__close"
                title="Remove"
                @click.stop="store.removeQuery(query.id)"
              >
                <i class="pi pi-times-circle"></i>
              </button>
            </span>
          </div>

          <input
            ref="searchInput"
            v-model="store.searchText"
            type="text"
            class="wise-search-bar__input"
            :placeholder="store.queries.length === 0 ? 'Search using text, images, or audio...' : 'Add more text...'"
            autocomplete="off"
            @keydown.enter.prevent="handleSubmit"
            @focus="handleInputFocus"
          />

          <div class="wise-search-bar__actions">
            <button
              v-if="store.queries.length > 0 || store.searchText"
              type="button"
              class="wise-search-bar__clear-btn"
              title="Clear all search terms"
              @click="handleClear"
            >
              <i class="pi pi-times"></i>
            </button>
            <button
              type="submit"
              class="wise-btn wise-btn--icon wise-btn--primary"
              :disabled="store.loading"
              title="Search"
            >
              <i v-if="store.loading" class="pi pi-spin pi-spinner"></i>
              <i v-else class="pi pi-search"></i>
            </button>
          </div>
        </div>
      </form>

      <!-- Expandable dropdown panel -->
      <Transition name="dropdown">
        <div v-if="dropdownOpen" class="wise-search-bar__dropdown">
          <div class="wise-search-bar__modality-buttons">
            <button
              type="button"
              class="wise-btn wise-btn--modality"
              :class="{ active: expandedModality === 'text' }"
              @click="toggleModality('text')"
            >
              <i class="pi pi-pencil"></i> Text
            </button>
            <button
              v-if="store.viewModality !== 'VideoAudio'"
              type="button"
              class="wise-btn wise-btn--modality"
              :class="{ active: expandedModality === 'image' }"
              @click="toggleModality('image')"
            >
              <i class="pi pi-image"></i> Image
            </button>
            <button
              type="button"
              class="wise-btn wise-btn--modality"
              :class="{ active: expandedModality === 'audio' }"
              @click="toggleModality('audio')"
            >
              <i class="pi pi-volume-up"></i> Audio
            </button>
          </div>

          <!-- Expanded modality forms -->
          <Transition name="panel" mode="out-in">
            <div v-if="expandedModality === 'text'" key="text" class="wise-modality-form">
              <p class="wise-modality-form__hint">
                Describe what you want to find using natural language, then press Add or Enter.
              </p>
              <div class="wise-modality-form__row">
                <input
                  ref="textInputEl"
                  v-model="textInput"
                  type="text"
                  class="wise-input"
                  placeholder="Enter a text query"
                  @keydown.enter.prevent="addTextQuery"
                />
                <button type="button" class="wise-btn wise-btn--primary" @click="addTextQuery">
                  Add Text Query
                </button>
              </div>
            </div>

            <div v-else-if="expandedModality === 'image'" key="image" class="wise-modality-form">
              <div
                class="wise-upload-zone"
                @dragover.prevent="dragActive = true"
                @dragleave="dragActive = false"
                @drop.prevent="handleImageDrop"
                :class="{ 'wise-upload-zone--active': dragActive }"
                @click="imageFileInput?.click()"
              >
                <i class="pi pi-upload"></i>
                <p>Drag an image file or click here to upload</p>
              </div>
              <input
                ref="imageFileInput"
                type="file"
                accept="image/*"
                style="display: none"
                @change="handleImageFileSelect"
              />
            </div>

            <div v-else-if="expandedModality === 'audio'" key="audio" class="wise-modality-form">
              <div
                class="wise-upload-zone"
                @dragover.prevent="audioDragActive = true"
                @dragleave="audioDragActive = false"
                @drop.prevent="handleAudioDrop"
                :class="{ 'wise-upload-zone--active': audioDragActive }"
                @click="audioFileInput?.click()"
              >
                <i class="pi pi-upload"></i>
                <p>Drag an audio file or click here to upload</p>
              </div>
              <input
                ref="audioFileInput"
                type="file"
                accept="audio/*"
                style="display: none"
                @change="handleAudioFileSelect"
              />
            </div>
          </Transition>

          <div v-if="store.queries.length > 0 || store.searchText" class="wise-search-bar__clear-row">
            <button type="button" class="wise-btn" @click="handleClear">
              Clear search
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useWiseSearchStore } from '@/stores/wiseSearch'
import type { Query, ViewModality } from '@/types/wise'

const store = useWiseSearchStore()

const searchInput = ref<HTMLInputElement | null>(null)
const hoverZone = ref<HTMLElement | null>(null)
const textInputEl = ref<HTMLInputElement | null>(null)
const imageFileInput = ref<HTMLInputElement | null>(null)
const audioFileInput = ref<HTMLInputElement | null>(null)
const expandedModality = ref<string | null>(null)
const textInput = ref('')
const dragActive = ref(false)
const audioDragActive = ref(false)

// ── Dropdown hover logic ─────────────────────────────────────────────

const dropdownOpen = ref(false)
const pinned = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | null = null
let showTimer: ReturnType<typeof setTimeout> | null = null

function showDropdown() {
  if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
  if (showTimer) { clearTimeout(showTimer); showTimer = null }
  showTimer = setTimeout(() => {
    dropdownOpen.value = true
    showTimer = null
  }, 400)
}

function handleInputFocus() {
  pinned.value = true
  if (showTimer) { clearTimeout(showTimer); showTimer = null }
  if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
  dropdownOpen.value = true
}

function scheduleHide() {
  if (showTimer) { clearTimeout(showTimer); showTimer = null }
  if (pinned.value) {
    return
  }
  if (hideTimer) {
    clearTimeout(hideTimer)
  }
  hideTimer = setTimeout(() => {
    dropdownOpen.value = false
    expandedModality.value = null
  }, 300)
}

function closeDropdown() {
  if (hideTimer) { clearTimeout(hideTimer); hideTimer = null }
  if (showTimer) { clearTimeout(showTimer); showTimer = null }
  pinned.value = false
  dropdownOpen.value = false
  expandedModality.value = null
}

function handleClickOutside(e: MouseEvent) {
  if (hoverZone.value && !hoverZone.value.contains(e.target as Node)) {
    closeDropdown()
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleClickOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleClickOutside)
  if (hideTimer) {
    clearTimeout(hideTimer)
  }
  if (showTimer) {
    clearTimeout(showTimer)
  }
})

// ── Other logic ──────────────────────────────────────────────────────

const currentTargetValue = computed(() => {
  return `${store.viewModality}:${store.featureExtractorId}`
})

function handleTargetChange(e: Event) {
  const value = (e.target as HTMLSelectElement).value
  const [modality, ...rest] = value.split(':')
  const extractorId = rest.join(':')
  store.setViewModality(modality as ViewModality)
  store.setFeatureExtractor(extractorId)
  if (store.isHomePage) {
    store.fetchFeatured()
  } else {
    store.performSearch()
  }
}

function toggleModality(mod: string) {
  expandedModality.value = expandedModality.value === mod ? null : mod
  pinned.value = true
}

function tagClass(query: Query) {
  const map: Record<string, string> = {
    TEXT: 'wise-tag--text',
    IMAGE_FILE: 'wise-tag--image',
    IMAGE_URL: 'wise-tag--image',
    INTERNAL_IMAGE: 'wise-tag--image',
    AUDIO_FILE: 'wise-tag--audio',
    AUDIO_URL: 'wise-tag--audio',
    METADATA: 'wise-tag--metadata',
  }
  return map[query.type] || ''
}

function addTextQuery() {
  const trimmed = textInput.value.trim()
  if (!trimmed) {
    return
  }
  store.addQuery({
    id: crypto.randomUUID(),
    type: 'TEXT',
    displayText: trimmed,
    value: trimmed,
  })
  textInput.value = ''
  closeDropdown()
  store.performSearch()
}

function handleImageDrop(e: DragEvent) {
  dragActive.value = false
  const file = e.dataTransfer?.files[0]
  if (file && file.type.startsWith('image/')) {
    addFileQuery(file, 'IMAGE_FILE')
    closeDropdown()
  }
}

function handleImageFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) {
    addFileQuery(file, 'IMAGE_FILE')
    closeDropdown()
  }
  if (imageFileInput.value) {
    imageFileInput.value.value = ''
  }
}

function handleAudioDrop(e: DragEvent) {
  audioDragActive.value = false
  const file = e.dataTransfer?.files[0]
  if (file && file.type.startsWith('audio/')) {
    addFileQuery(file, 'AUDIO_FILE')
    closeDropdown()
  }
}

function handleAudioFileSelect(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) {
    addFileQuery(file, 'AUDIO_FILE')
    closeDropdown()
  }
  if (audioFileInput.value) {
    audioFileInput.value.value = ''
  }
}

function addFileQuery(file: File, type: 'IMAGE_FILE' | 'AUDIO_FILE') {
  store.addQuery({
    id: crypto.randomUUID(),
    type,
    displayText: file.name,
    value: file,
  })
  store.performSearch()
}

function handleSubmit() {
  closeDropdown()
  store.performSearch()
}

function handleClear() {
  store.clearQueries()
  closeDropdown()
}
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;
.wise-search-bar {
  margin-bottom: 1.5rem;

  &__controls {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-top: 1rem;
    margin-bottom: 0.75rem;
  }

  &__target-select {
    display: flex;
    align-items: center;
    gap: 0.5rem;

    label {
      color: v.$text-secondary;
      font-size: 0.875rem;
      white-space: nowrap;
    }
  }

  &__hover-zone {
    position: relative;
  }

  &__form {
    width: 100%;
  }

  &__input-wrapper {
    display: flex;
    align-items: center;
    background: v.$surface-raised;
    border: 1px solid v.$border-color;
    border-radius: 8px;
    padding: 0.25rem 0.5rem;
    transition: border-color 0.2s;

    &:focus-within {
      border-color: v.$primary-color;
    }
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    padding-right: 0.5rem;
  }

  &__input {
    flex: 1;
    min-width: 120px;
    background: transparent;
    border: none;
    outline: none;
    color: v.$text-color;
    font-size: 1rem;
    padding: 0.5rem 0.25rem;

    &::placeholder {
      color: v.$text-muted;
    }
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    flex-shrink: 0;
    padding-left: 0.25rem;
  }

  &__clear-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    flex-shrink: 0;
    border: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.1);
    color: v.$text-secondary;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;

    i {
      font-size: 0.9rem;
      width: 16px;
      height: 16px;
      line-height: 16px;
      text-align: center;
    }

    &:hover {
      background: rgba(v.$error-color, 0.2);
      color: v.$error-color;
    }
  }

  // ── Dropdown panel ───────────────────────────────────────────────

  &__dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: 100;
    margin-top: 0;
    padding: 0.75rem;
    background: v.$surface-raised;
    border: 1px solid v.$border-color;
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4), 0 2px 8px rgba(0, 0, 0, 0.25);
    clip-path: inset(0 -50px -50px -50px);
    transform-origin: top center;
  }

  &__modality-buttons {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
  }

  &__clear-row {
    margin-top: 0.75rem;
  }
}

// ── Dropdown transition ──────────────────────────────────────────────

.dropdown-enter-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.dropdown-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.dropdown-enter-from {
  opacity: 0;
  transform: translateY(-6px) scaleY(0.96);
}
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px) scaleY(0.98);
}

// ── Panel (modality form) transition ─────────────────────────────────

.panel-enter-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.panel-leave-active {
  transition: opacity 0.1s ease, transform 0.1s ease;
}
.panel-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}
.panel-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

// ── Shared component styles ──────────────────────────────────────────

.wise-select {
  background: v.$surface-raised;
  color: v.$text-color;
  border: 1px solid v.$border-color;
  border-radius: 6px;
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  cursor: pointer;

  optgroup {
    color: v.$text-secondary;
  }

  option {
    background: v.$surface-color;
    color: v.$text-color;
  }
}

.wise-input {
  background: v.$surface-raised;
  color: v.$text-color;
  border: 1px solid v.$border-color;
  border-radius: 6px;
  padding: 0.5rem 0.75rem;
  font-size: 0.875rem;
  flex: 1;

  &::placeholder {
    color: v.$text-muted;
  }

  &:focus {
    outline: none;
    border-color: v.$primary-color;
  }
}

.wise-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.375rem 0.2rem 0.5rem;
  border-radius: 4px;
  font-size: 0.8rem;
  white-space: nowrap;
  max-width: 240px;

  &--text {
    background: rgba(52, 112, 219, 0.2);
    color: #6bb3ff;
  }
  &--image {
    background: rgba(46, 204, 113, 0.2);
    color: #6dd5a0;
  }
  &--audio {
    background: rgba(243, 156, 18, 0.2);
    color: #f5c463;
  }
  &--metadata {
    background: rgba(155, 89, 182, 0.2);
    color: #c49dde;
  }

  &__icon {
    display: flex;
    align-items: center;

    i {
      font-size: 0.75rem;
      width: 14px;
      height: 14px;
      line-height: 14px;
      text-align: center;
    }
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    background: none;
    border: none;
    cursor: pointer;
    color: inherit;
    padding: 0;
    opacity: 0.8;
    transition: opacity 0.1s, color 0.1s;

    i {
      font-size: 0.85rem;
      width: 16px;
      height: 16px;
      line-height: 16px;
      text-align: center;
    }

    &:hover {
      opacity: 1;
      color: v.$error-color;
    }
  }
}

.wise-modality-form {
  background: v.$surface-raised;
  color: v.$text-color;
  padding: 1rem;

  &__hint {
    color: v.$text-secondary;
    font-size: 0.85rem;
    margin: 0 0 0.75rem;
  }

  &__row {
    display: flex;
    gap: 0.5rem;
  }
}

.wise-upload-zone {
  border: 2px dashed v.$border-color;
  border-radius: 8px;
  padding: 2rem;
  text-align: center;
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
  color: v.$text-secondary;

  i {
    font-size: 1.5rem;
    width: 24px;
    height: 24px;
    line-height: 24px;
    text-align: center;
    margin-bottom: 0.5rem;
  }

  p {
    margin: 0.5rem 0 0;
    font-size: 0.875rem;
  }

  &:hover,
  &--active {
    border-color: v.$primary-color;
    background: rgba(v.$primary-color, 0.05);
  }
}
</style>
