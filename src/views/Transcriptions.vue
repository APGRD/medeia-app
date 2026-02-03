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
    <div class="transcriptions">
        <div class="container">
            <div class="transcriptions__header">
                <h4>Transcriptions</h4>
                <form class="transcriptions__search ms-4" @submit.prevent="performSearch">
                    <div class="search-wrapper">
                        <input
                            v-model="searchQuery"
                            type="text"
                            placeholder="Search transcriptions &amp; timeline events..."
                            class="search-wrapper__input"
                            @keyup.enter="performSearch"
                        />
                        <div class="search-wrapper__actions">
                            <button
                                v-if="searchQuery"
                                type="button"
                                class="search-wrapper__clear"
                                @click="clearSearch"
                            >
                                <i class="pi pi-times"></i>
                            </button>
                            <button
                                type="submit"
                                class="wise-btn wise-btn--icon wise-btn--primary"
                                title="Search"
                            >
                                <i v-if="searching" class="pi pi-spin pi-spinner"></i>
                                <i v-else class="pi pi-search"></i>
                            </button>
                        </div>
                    </div>
                </form>
            </div>

            <div v-if="loading && !isSearchActive" class="loading">
                Loading transcriptions...
            </div>
            <div v-if="searching" class="loading">Searching...</div>

            <div v-if="error" class="error">{{ error }}</div>

            <div v-if="isSearchActive && !searching" class="search-status">
        <span>
          {{ searchResults.length }}
          result{{ searchResults.length !== 1 ? 's' : '' }}
          for &ldquo;<strong>{{ activeSearchTerm }}</strong>&rdquo;
        </span>
                <button class="app-btn search-status__clear" @click="clearSearch">Clear</button>
            </div>

            <!-- Normal grid view -->
            <div v-if="!loading && !error && !isSearchActive" class="transcriptions__list">
                <div
                    v-for="transcription in transcriptions"
                    :key="transcription.id"
                    class="card transcription-card"
                >
                    <img
                        v-if="transcription.thumbnailUrl"
                        :src="transcription.thumbnailUrl"
                        :alt="transcription.title"
                        class="transcription-card__thumbnail"
                    />
                    <h4>{{ transcription.title }}</h4>
                    <div class="transcription-card__meta">
                        <span v-if="transcription.id">ID: {{ transcription.id }}</span>
                        <span v-if="transcription.recordingDate">{{ transcription.recordingDate }}</span>
                        <span v-if="transcription.mediaDuration">{{ transcription.mediaDuration }}</span>
                    </div>
                    <div class="transcription-card__actions">
                        <router-link :to="`/transcription/${transcription.id}`">
                            <button class="app-btn app-btn--active me-2 mb-2">View Transcription</button>
                        </router-link>
                        <router-link :to="`/transcription/${transcription.id}/timeline`">
                            <button class="app-btn app-btn--active">Explore Timeline</button>
                        </router-link>
                    </div>
                </div>
            </div>

            <!-- Search results -->
            <div v-if="!loading && !error && isSearchActive && !searching" class="search-results">
                <div
                    v-for="result in searchResults"
                    :key="result.transcription.id"
                    class="search-result"
                >
                    <div class="card transcription-card search-result__card">
                        <img
                            v-if="result.transcription.thumbnailUrl"
                            :src="result.transcription.thumbnailUrl"
                            :alt="result.transcription.title"
                            class="transcription-card__thumbnail"
                        />
                        <h4>{{ result.transcription.title }}</h4>
                        <div class="transcription-card__meta">
                            <span v-if="result.transcription.id">ID: {{ result.transcription.id }}</span>
                            <span v-if="result.transcription.recordingDate">{{ result.transcription.recordingDate }}</span>
                            <span v-if="result.transcription.mediaDuration">{{ result.transcription.mediaDuration }}</span>
                        </div>
                        <div class="search-result__badges">
                            <span v-if="result.titleMatch" class="match-badge match-badge--title">Document match</span>
                            <span v-if="result.matchingEvents.length" class="match-badge match-badge--events">
                {{ result.matchingEvents.length }} event{{ result.matchingEvents.length !== 1 ? 's' : '' }}
              </span>
                        </div>
                        <router-link :to="`/transcription/${result.transcription.id}`">
                            <button class="app-btn app-btn--active me-2 mb-2">View Transcription</button>
                        </router-link>
                        <router-link :to="`/transcription/${result.transcription.id}/timeline`">
                            <button class="app-btn app-btn--active">Explore Timeline</button>
                        </router-link>
                    </div>

                    <div v-if="result.matchingEvents.length" class="search-result__events">
                        <div class="event-blocks">
                            <div
                                v-for="evt in result.matchingEvents"
                                :key="evt.id"
                                class="event-block"
                                :style="{ backgroundColor: evt.color }"
                                @mouseenter="onEventHover(evt, $event, result.mediaUrl)"
                                @mousemove="onEventMouseMove($event)"
                                @mouseleave="onEventLeave"
                                @click="navigateToEvent(result.transcription.id, evt)"
                            ></div>
                        </div>
                    </div>
                </div>

                <div v-if="searchResults.length === 0" class="text-center mt-4">
                    <p>No matching transcriptions or events found.</p>
                </div>
            </div>

            <div v-if="!loading && !isSearchActive && transcriptions.length === 0" class="text-center">
                <p>No transcriptions found.</p>
            </div>
        </div>

        <!-- Tooltip -->
        <div
            v-show="hoveredEvent"
            class="search-tooltip"
            :class="{ 'search-tooltip--with-preview': stripEvent }"
            :style="{ left: tooltipPos.x + 'px', top: tooltipPos.y + 'px' }"
        >
            <template v-if="hoveredEvent">
                <div class="search-tooltip__type">
          <span
              class="search-tooltip__swatch"
              :style="{ backgroundColor: hoveredEvent.color }"
          ></span>
                    {{ hoveredEvent.typeLabel }}
                </div>
                <div class="search-tooltip__label">{{ hoveredEvent.label }}</div>
                <div class="search-tooltip__time">
                    {{ formatTime(hoveredEvent.startTime) }} &ndash;
                    {{ formatTime(hoveredEvent.endTime) }}
                    ({{ formatDuration(hoveredEvent.duration) }})
                </div>
                <div v-if="stripEvent" class="search-tooltip__preview">
                    <EventThumbnailStrip
                        compact
                        :video-filename="hoveredMediaUrl!"
                        :start-time="stripEvent.startTime"
                        :end-time="stripEvent.endTime"
                        :frames="4"
                    />
                </div>
            </template>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useTranscriptionsStore } from '../stores/transcriptions'
import { transcriptionsService } from '../services/api'
import EventThumbnailStrip from '../components/EventThumbnailStrip.vue'
import eventVars from '../styles/events.module.scss'

// ── Types ────────────────────────────────────

interface SearchEvent {
    id: string
    type: string
    typeLabel: string
    label: string
    startTime: number
    endTime: number
    duration: number
    color: string
    data: Record<string, any>
}

interface SearchResult {
    transcription: any
    titleMatch: boolean
    matchingEvents: SearchEvent[]
    mediaUrl: string | undefined
}

// ── Constants ────────────────────────────────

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

// ── Store & Router ───────────────────────────

const router = useRouter()
const store = useTranscriptionsStore()
const { transcriptions, loading, error } = storeToRefs(store)

// ── Search State ─────────────────────────────

const searchQuery = ref('')
const activeSearchTerm = ref('')
const searching = ref(false)
const searchResults = ref<SearchResult[]>([])
const isSearchActive = computed(() => activeSearchTerm.value.length > 0)

// ── Tooltip State ────────────────────────────

const hoveredEvent = ref<SearchEvent | null>(null)
const hoveredMediaUrl = ref<string | undefined>(undefined)
const tooltipPos = ref({ x: 0, y: 0 })

const STRIP_DELAY = 300
const stripEvent = ref<SearchEvent | null>(null)
let stripTimer: ReturnType<typeof setTimeout> | null = null

watch(hoveredEvent, (event) => {
    if (stripTimer) {
        clearTimeout(stripTimer)
        stripTimer = null
    }
    stripEvent.value = null
    if (event && hoveredMediaUrl.value) {
        stripTimer = setTimeout(() => {
            stripEvent.value = event
        }, STRIP_DELAY)
    }
})

// ── Timeline Helpers ─────────────────────────

function buildTimelineLookup(transcription: any): Map<string, number> {
    const map = new Map<string, number>()
    for (const entry of transcription?.timeline || []) {
        if (entry.id) {
            const val = parseFloat(entry.interval)
            map.set(entry.id, isNaN(val) ? 0 : val)
        }
    }
    return map
}

function resolveTimeRef(timeRef: string, lookup: Map<string, number>): number | null {
    if (!timeRef) {
      return null
    }
    const id = timeRef.replace(/^#/, '')
    const val = lookup.get(id)
    return val !== undefined ? val : null
}

// ── Search Logic (API-driven) ────────────────

async function performSearch() {
    const query = searchQuery.value.trim()
    if (!query) {
        clearSearch()
        return
    }

    searching.value = true
    activeSearchTerm.value = query

    try {
        const response = await transcriptionsService.search(query)
        const apiResults = response.results || []

        // Load full transcription data for matched results (for timeline resolution)
        await Promise.allSettled(
            apiResults.map((r: any) => store.fetchAndCacheTranscription(r.id)),
        )

        const results: SearchResult[] = []
        for (const apiResult of apiResults) {
            const fullData = store.transcriptionCache[apiResult.id]

            // Use summary from the already-loaded list, falling back to API result
            const transcriptionSummary = transcriptions.value.find(
                (t) => t.id === apiResult.id,
            ) || { id: apiResult.id, title: apiResult.title }

            // Resolve API match objects into SearchEvent objects with real times
            const matchingEvents: SearchEvent[] = []
            const matches = Array.isArray(apiResult.matches) ? apiResult.matches : []
            if (fullData && matches.length) {
                const lookup = buildTimelineLookup(fullData)
                for (const match of matches) {
                    const matchType = match.matchType || 'utterance'
                    const startTime = resolveTimeRef(match.start, lookup)
                    const endTime = resolveTimeRef(match.end, lookup)
                    if (startTime !== null && endTime !== null && endTime > startTime) {
                        let type: string
                        let typeLabel: string
                        let label: string
                        let color: string

                        if (matchType === 'act' || matchType === 'scene') {
                            type = matchType
                            typeLabel = matchType === 'act' ? 'Act' : 'Scene'
                            label = match.heading || `${typeLabel} ${match.number || ''}`
                            color = EVENT_COLORS[type] ?? '#999'
                        } else {
                            type = 'utterance'
                            typeLabel = 'Utterance'
                            label = `${match.speaker}: ${(match.text || '').substring(0, 80)}`
                            color = EVENT_COLORS.utterance ?? '#F5A623'
                        }

                        matchingEvents.push({
                            id: `match-${matchingEvents.length}`,
                            type,
                            typeLabel,
                            label,
                            startTime,
                            endTime,
                            duration: endTime - startTime,
                            color,
                            data: match,
                        })
                    }
                }
            }

            results.push({
                transcription: transcriptionSummary,
                titleMatch: matches.length === 0,
                matchingEvents,
                mediaUrl: fullData?.mediaUrl,
            })
        }

        searchResults.value = results
    } catch (e: any) {
        console.error('Search error:', e)
    } finally {
        searching.value = false
    }
}

function clearSearch() {
    searchQuery.value = ''
    activeSearchTerm.value = ''
    searchResults.value = []
}

// ── Event Tooltip ────────────────────────────

function onEventHover(event: SearchEvent, e: MouseEvent, mediaUrl: string | undefined) {
    hoveredEvent.value = event
    hoveredMediaUrl.value = mediaUrl
    tooltipPos.value = { x: e.clientX + 14, y: e.clientY + 14 }
}

function onEventMouseMove(e: MouseEvent) {
    tooltipPos.value = { x: e.clientX + 14, y: e.clientY + 14 }
}

function onEventLeave() {
    hoveredEvent.value = null
    hoveredMediaUrl.value = undefined
}

// ── Navigation ───────────────────────────────

function navigateToEvent(transcriptionId: string, event: SearchEvent) {
    router.push({
        path: `/transcription/${transcriptionId}/timeline`,
        query: {
            selectType: event.type,
            selectStart: String(event.startTime),
        },
    })
}

// ── Time Formatting ──────────────────────────

function formatTime(seconds: number): string {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = Math.floor(seconds % 60)
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    }
    return `${m}:${String(s).padStart(2, '0')}`
}

function formatDuration(seconds: number): string {
    if (seconds < 1) {
      return `${(seconds * 1000).toFixed(0)}ms`
    }
    if (seconds < 60) {
      return `${seconds.toFixed(1)}s`
    }
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    if (m >= 60) {
        const h = Math.floor(m / 60)
        const rm = m % 60
        return `${h}h ${rm}m ${s}s`
    }
    return `${m}m ${s}s`
}

// ── Lifecycle ────────────────────────────────

onMounted(() => {
    store.fetchTranscriptions()
})

onUnmounted(() => {
    if (stripTimer) {
      clearTimeout(stripTimer)
    }
})
</script>

<style scoped lang="scss">
@use '../styles/variables' as v;

.transcriptions {
    padding: 2rem 0;

    h4 {
        font-size: 16px;
    }
}

.transcriptions__header {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    margin-bottom: 1.5rem;

    h4 {
        margin: 0;
    }
}

.transcriptions__search {
    flex: 1;
    max-width: 560px;
}

.search-wrapper {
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

    &__clear {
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
        }

        &:hover {
            background: rgba(v.$error-color, 0.2);
            color: v.$error-color;
        }
    }

}

.search-status {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0;
    margin-bottom: 1rem;
    font-size: 0.9rem;
    color: v.$text-secondary;
    border-bottom: 1px solid v.$border-color;
}

.search-status__clear {
    font-size: 0.8rem;
}

/* ── Normal grid view ──────────────────────── */

.transcriptions__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 1.5rem;
}

/* ── Transcription cards (shared) ──────────── */

.transcription-card {
    &__thumbnail {
        width: 100%;
        height: auto;
        margin-bottom: 1rem;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        background-color: v.$surface-raised;
    }

    h4 {
        margin-bottom: 0.5rem;
        color: #e2e8f0;
    }

    &__meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.25rem 0.75rem;
        font-size: 0.9rem;
        color: v.$text-secondary;
        margin-bottom: 1rem;

        span:not(:last-child)::after {
            content: '·';
            margin-left: 0.75rem;
            color: #4a5568;
        }
    }

    .btn {
        text-decoration: none;
    }

    &__actions {
        display: flex;

        button {
            line-height: normal;
        }
    }
}

/* ── Search results ────────────────────────── */

.search-results {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.search-result {
    display: flex;
    gap: 1rem;
    align-items: flex-start;
}

.search-result__card {
    flex: 0 0 320px;
    min-width: 260px;
}

.search-result__badges {
    display: flex;
    gap: 0.4rem;
    margin-bottom: 0.75rem;
}

.match-badge {
    display: inline-block;
    padding: 0.15rem 0.5rem;
    border-radius: 3px;
    font-size: 0.75rem;
    font-weight: 500;
}

.match-badge--title {
    background: rgba(v.$primary-color, 0.15);
    color: v.$primary-color;
    border: 1px solid rgba(v.$primary-color, 0.3);
}

.match-badge--events {
    background: rgba(v.$success-color, 0.15);
    color: v.$success-color;
    border: 1px solid rgba(v.$success-color, 0.3);
}

.search-result__events {
    flex: 1;
    min-width: 0;
}

.event-blocks {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
}

.event-block {
    width: 22px;
    height: 22px;
    border-radius: 0;
    cursor: pointer;
    transition: transform 0.1s, box-shadow 0.1s;
    opacity: 0.9;

    &:hover {
        transform: scale(1.3);
        opacity: 1;
        box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.5);
        z-index: 1;
    }
}

/* ── Tooltip ───────────────────────────────── */

.search-tooltip {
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

.search-tooltip__preview {
    margin-top: 0.4rem;
    margin-bottom: 0.4rem;
    border-top: 1px solid rgba(255, 255, 255, 0.15);
    padding-top: 0.4rem;
}

.search-tooltip__type {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-weight: 600;
    margin-bottom: 0.15rem;
}

.search-tooltip__swatch {
    display: inline-block;
    width: 10px;
    height: 10px;
}

.search-tooltip__label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 300px;
}

.search-tooltip__time {
    color: #bbb;
    font-size: 0.72rem;
}

/* ── Responsive ────────────────────────────── */

@media (max-width: 768px) {
    .transcriptions__header {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.75rem;
    }

    .transcriptions__search {
        max-width: none;
    }

    .search-result {
        flex-direction: column;
    }

    .search-result__card {
        flex: none;
        width: 100%;
    }
}
</style>
