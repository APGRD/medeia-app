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
  <div class="transcription-detail">
    <div class="container">
      <div v-if="loading" class="loading">Loading transcription...</div>
      <div v-if="error" class="error">{{ error }}</div>

      <div v-if="!loading && currentTranscription">
        <!-- Header: title left, video right -->
        <div class="td-header">
          <div class="td-header__info">
            <h4>{{ currentTranscription.title }}</h4>
            <div class="td-header__meta">
              <span v-if="currentTranscription.author" class="meta-item">
                <span>Author:</span> {{ currentTranscription.author }}
              </span>
              <span v-if="currentTranscription.venue" class="meta-item">
                <span>Venue:</span> {{ currentTranscription.venue }}
              </span>
              <span v-if="currentTranscription.recordingDate" class="meta-item">
                <span>Recorded:</span> {{ currentTranscription.recordingDate }}
              </span>
              <span v-if="currentTranscription.transcriber" class="meta-item">
                <span>Transcriber:</span> {{ currentTranscription.transcriber }}
              </span>
              <span v-if="currentTranscription.mediaDuration" class="meta-item">
                <span>Duration:</span> {{ currentTranscription.mediaDuration }}
              </span>
            </div>
            <button class="app-btn app-btn--active me-2 mt-2" @click="goToTimeline">
              Explore Timeline
            </button>
            <button
              v-if="currentTranscription.recordingId"
              class="app-btn app-btn--active me-2 mt-2"
              @click="goToRecording"
            >
              View Recording
            </button>
          </div>
          <div v-if="currentTranscription.videoUrl" class="td-header__video">
            <VideoPlayer
              ref="videoPlayerRef"
              :src="currentTranscription.videoUrl"
              :poster="currentTranscription.thumbnailUrl || ''"
            />
          </div>
        </div>

        <!-- Tabs + XML side panel -->
        <div class="td-content">
          <Tabs :value="activeTab" @update:value="activeTab = String($event)" class="td-tabs">
            <TabList class="td-tablist">
              <Tab value="speech">Speech</Tab>
              <Tab value="structure">Structure</Tab>
              <Tab value="stage">Stage</Tab>
              <Tab value="bodyCount">Body Count</Tab>
              <Tab value="cast">Cast</Tab>

              <!-- Right-aligned toolbar items inside the tab bar -->
              <div class="td-tablist__actions">
                <button
                  class="app-btn app-btn--active"
                  @click="toggleXMLView"
                >
                  {{ showXML ? 'Hide TEI XML' : 'Show TEI XML' }}
                </button>
              </div>
            </TabList>

            <div class="td-panels-wrapper">
              <TabPanels class="td-tab-panels">
                <!-- Speech Tab -->
                <TabPanel value="speech">
                  <div class="tab-content-inner">
                    <TranscriptionText
                      :transcription="currentTranscription"
                      @timestamp-click="handleTimestampClick"
                    />
                  </div>
                </TabPanel>

                <!-- Structure Tab -->
                <TabPanel value="structure">
                  <div class="tab-content-inner">
                    <div v-if="structureEvents.length" class="events-list">
                      <div
                        v-for="(event, i) in structureEvents"
                        :key="`struct-${i}`"
                        class="event-item"
                        :class="{ 'event-item--scene': event.level === 'scene' }"
                      >
                        <span
                          v-if="event.startSeconds !== null"
                          class="event-item__timestamp"
                          @click="handleTimestampClick(event.startSeconds!)"
                          :title="`Jump to ${formatTimestamp(event.startSeconds!)}`"
                        >
                          [{{ formatTimestamp(event.startSeconds!) }}]
                        </span>
                        <span class="event-item__type">{{ event.label }}</span>
                      </div>
                    </div>
                    <div v-else class="events-empty">
                      <p>No structure events found.</p>
                    </div>
                  </div>
                </TabPanel>

                <!-- Stage Tab -->
                <TabPanel value="stage">
                  <div class="tab-content-inner">
                    <div v-if="stageEvents.length" class="events-list">
                      <div
                        v-for="(event, i) in stageEvents"
                        :key="`stage-${i}`"
                        class="event-item"
                      >
                        <span
                          v-if="event.startSeconds !== null"
                          class="event-item__timestamp"
                          @click="handleTimestampClick(event.startSeconds!)"
                          :title="`Jump to ${formatTimestamp(event.startSeconds!)}`"
                        >
                          [{{ formatTimestamp(event.startSeconds!) }}]
                        </span>
                        <span class="event-item__type">{{ event.type || 'Stage' }}</span>
                        <span v-if="event.setting" class="event-item__detail">{{ event.setting }}</span>
                        <span v-if="event.description" class="event-item__detail">{{ event.description }}</span>
                      </div>
                    </div>
                    <div v-else class="events-empty">
                      <p>No stage events found.</p>
                    </div>
                  </div>
                </TabPanel>

                <!-- Body Count Tab -->
                <TabPanel value="bodyCount">
                  <div class="tab-content-inner">
                    <div v-if="bodyCountEvents.length" class="events-list">
                      <div
                        v-for="(event, i) in bodyCountEvents"
                        :key="`bc-${i}`"
                        class="event-item"
                      >
                        <span
                          v-if="event.startSeconds !== null"
                          class="event-item__timestamp"
                          @click="handleTimestampClick(event.startSeconds!)"
                          :title="`Jump to ${formatTimestamp(event.startSeconds!)}`"
                        >
                          [{{ formatTimestamp(event.startSeconds!) }}]
                        </span>
                        <span class="event-item__type">Body count: {{ event.count }}</span>
                        <span v-if="event.personType" class="event-item__detail">({{ event.personType }})</span>
                      </div>
                    </div>
                    <div v-else class="events-empty">
                      <p>No body count events found.</p>
                    </div>
                  </div>
                </TabPanel>

                <!-- Cast Tab -->
                <TabPanel value="cast">
                  <div class="tab-content-inner">
                    <div v-if="currentTranscription.cast?.length" class="cast-table-wrapper">
                      <table class="cast-table">
                        <thead>
                          <tr>
                            <th>Role</th>
                            <th>Actor</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr v-for="member in currentTranscription.cast" :key="member.roleId">
                            <td class="cast-table__role">{{ member.role }}</td>
                            <td class="cast-table__actor">{{ member.actor || '—' }}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <div v-else class="events-empty">
                      <p>No cast information available.</p>
                    </div>
                  </div>
                </TabPanel>
              </TabPanels>

              <!-- XML side panel -->
              <div class="td-xml-panel" :class="{ 'td-xml-panel--open': showXML }">
                <div class="td-xml-panel__header">
                  <h3>TEI XML Source</h3>
                  <button class="app-btn" @click="showXML = false">
                    Close
                  </button>
                </div>
                <div class="td-xml-panel__content">
                  <pre><code>{{ teiData?.xml }}</code></pre>
                </div>
              </div>
            </div>
          </Tabs>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useTranscriptionsStore } from '../stores/transcriptions'
import { transcriptionsService, type ParsedXMLResult } from '@/services/api'
import TranscriptionText from '@/components/TranscriptionText.vue'
import VideoPlayer from '@/components/VideoPlayer.vue'

const route = useRoute()
const router = useRouter()
const transcriptionsStore = useTranscriptionsStore()
const { currentTranscription, loading, error } = storeToRefs(transcriptionsStore)

const activeTab = ref<string>('speech')
const showXML = ref<boolean>(false)
const teiData = ref<ParsedXMLResult | null>(null)
const videoPlayerRef = ref<InstanceType<typeof VideoPlayer> | null>(null)

// ── Timeline resolution ──────────────────────

const timelineLookup = computed<Map<string, number>>(() => {
  const map = new Map<string, number>()
  const t = currentTranscription.value
  if (!t?.timeline) {
    return map
  }
  for (const entry of t.timeline) {
    if (entry.id && entry.interval) {
      map.set(entry.id, parseFloat(entry.interval))
    }
  }
  return map
})

function resolveTimeRef(ref: string): number | null {
  if (!ref) {
    return null
  }
  const id = ref.replace(/^#/, '')
  const seconds = timelineLookup.value.get(id)
  return seconds !== undefined ? seconds : null
}

function formatTimestamp(seconds: number): string {
  if (seconds == null || isNaN(seconds)) {
    return '00:00'
  }
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}

// ── Computed event lists ─────────────────────

interface StageEvent {
  type: string
  setting: string
  description: string
  start: string
  end: string
  startSeconds: number | null
}

const stageEvents = computed<StageEvent[]>(() => {
  const t = currentTranscription.value
  if (!t?.stage) {
    return []
  }
  return (t.stage as any[]).map((s) => ({
    ...s,
    startSeconds: resolveTimeRef(s.start),
  }))
})

interface BodyCountEvent {
  count: string
  personType: string
  start: string
  end: string
  startSeconds: number | null
}

const bodyCountEvents = computed<BodyCountEvent[]>(() => {
  const t = currentTranscription.value
  if (!t) {
    return []
  }
  const events: BodyCountEvent[] = []
  for (const act of t.acts || []) {
    for (const bc of act.bodyCount || []) {
      events.push({
        ...bc,
        startSeconds: resolveTimeRef(bc.start),
      })
    }
    for (const scene of act.scenes || []) {
      for (const bc of scene.bodyCount || []) {
        events.push({
          ...bc,
          startSeconds: resolveTimeRef(bc.start),
        })
      }
    }
  }
  for (const scene of t.scenes || []) {
    for (const bc of scene.bodyCount || []) {
      events.push({
        ...bc,
        startSeconds: resolveTimeRef(bc.start),
      })
    }
  }
  for (const bc of t.orphanBodyCount || []) {
    events.push({
      ...bc,
      startSeconds: resolveTimeRef(bc.start),
    })
  }
  return events
})

interface StructureEvent {
  level: 'act' | 'scene'
  label: string
  startSeconds: number | null
}

const structureEvents = computed<StructureEvent[]>(() => {
  const t = currentTranscription.value
  if (!t) {
    return []
  }
  const events: StructureEvent[] = []

  for (const act of t.acts || []) {
    const [startRef] = (act.synch || '').split(/\s+/)
    events.push({
      level: 'act',
      label: act.heading || `Act ${act.number}`,
      startSeconds: resolveTimeRef(startRef),
    })
    for (const scene of act.scenes || []) {
      const [sStart] = (scene.synch || '').split(/\s+/)
      events.push({
        level: 'scene',
        label: scene.heading || `Scene ${scene.number}`,
        startSeconds: resolveTimeRef(sStart),
      })
    }
  }

  for (const scene of t.scenes || []) {
    const [sStart] = (scene.synch || '').split(/\s+/)
    events.push({
      level: 'scene',
      label: scene.heading || `Scene ${scene.number}`,
      startSeconds: resolveTimeRef(sStart),
    })
  }

  return events
})

// ── Actions ──────────────────────────────────

async function loadTEI(id: string) {
  teiData.value = await transcriptionsService.getTEI(id)
}

function toggleXMLView() {
  showXML.value = !showXML.value
  if (showXML.value && !teiData.value) {
    loadTEI(currentTranscription.value?.id as string)
  }
}

function goToRecording() {
  if (currentTranscription.value?.recordingId) {
    router.push(`/recording/${currentTranscription.value.recordingId}`)
  }
}

function goToTimeline() {
  const id = route.params.id as string
  router.push(`/transcription/${id}/timeline`)
}

function handleTimestampClick(seconds: number) {
  if (videoPlayerRef.value) {
    videoPlayerRef.value.seekTo(seconds)
    videoPlayerRef.value.play()
  }
}

// ── Lifecycle ────────────────────────────────

onMounted(async () => {
  const id = route.params.id as string
  transcriptionsStore.fetchTranscriptionById(id)
  await loadTEI(id)
})

onUnmounted(() => {
  transcriptionsStore.clearCurrentTranscription()
  teiData.value = null
})
</script>

<style scoped lang="scss">
@use '../styles/variables' as v;

.transcription-detail {
  padding: 0;
}

/* ── Header: title left, video right ───────── */

.td-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  margin-bottom: 1.5rem;
}

.td-header__info {
  flex: 1;
  min-width: 0;

  h1 {
    margin: 0 0 0.75rem;
  }
}

.td-header__meta {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.9rem;
  color: v.$text-secondary;

  .meta-item strong {
    color: v.$text-color;
  }
}

.td-header__video {
  flex-shrink: 0;
  width: 100%;
  max-width: 800px;
}

/* ── Tabs ───────────────────────────────────── */

.td-content {
  position: relative;
}

.td-tabs {
  :deep(.p-tablist) {
    background: transparent;
  }

  :deep(.p-tabs-nav),
  :deep(.p-tablist-content) {
    background: transparent;
  }

  :deep(.p-tab) {
    background: transparent;
    color: v.$text-secondary;
    border-color: transparent;

    &:hover {
      color: v.$text-color;
    }

    &[data-p-active='true'] {
      color: v.$primary-color;
      background: transparent;
    }
  }

  :deep(.p-tabpanels) {
    background: transparent;
  }

  :deep(.p-tabpanel) {
    background: transparent;
    color: v.$text-color;
  }
}

.td-tablist {
  display: flex;
  align-items: center;
}

.td-tablist__actions {
  margin-left: auto;
  display: flex;
  gap: 0.5rem;
  align-items: center;
  padding: 0 0.25rem;
}

/* ── Panels wrapper: tab content + XML side-by-side ── */

.td-panels-wrapper {
  display: flex;
  flex-direction: row;
  overflow: hidden;
  min-height: 400px;
}

.td-tab-panels {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
}

.tab-content-inner {
  padding: 1.25rem 0.5rem;
}

/* ── XML Side Panel ────────────────────────── */

.td-xml-panel {
  width: 0;
  overflow: hidden;
  border-left: 1px solid transparent;
  transition: width 0.3s ease, border-color 0.3s ease;
  display: flex;
  flex-direction: column;
  min-height: 0;

  &--open {
    width: 50%;
    overflow-y: auto;
    overflow-x: hidden;
    border-left-color: v.$border-color;
  }
}

.td-xml-panel__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  background: v.$surface-raised;
  border-bottom: 1px solid v.$border-color;
  flex-shrink: 0;

  h3 {
    margin: 0;
    font-size: 0.95rem;
    color: v.$text-color;
  }
}

.td-xml-panel__content {
  flex: 1;
  overflow: auto;
  min-height: 0;

  pre {
    background-color: v.$background-color;
    padding: 1rem;
    margin: 0;
    color: v.$text-color;

    code {
      font-family: 'Monaco', 'Menlo', 'Consolas', monospace;
      font-size: 0.8rem;
      line-height: 1.4;
      color: v.$text-color;
      word-wrap: break-word;
      white-space: pre-wrap;
    }
  }
}

/* ── Event lists (shared across tabs) ──────── */

.events-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.event-item {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 4px;
  background: v.$surface-raised;
  font-size: 0.95rem;

  &--scene {
    margin-left: 1.5rem;
  }

  &__timestamp {
    color: v.$primary-color;
    font-family: monospace;
    font-size: 0.85rem;
    font-weight: bold;
    cursor: pointer;
    white-space: nowrap;

    &:hover {
      text-decoration: underline;
      color: lighten(#3498db, 15%);
    }
  }

  &__type {
    font-weight: 600;
    color: v.$text-color;
  }

  &__detail {
    color: v.$text-secondary;
  }
}

.events-empty {
  text-align: center;
  color: v.$text-muted;
  padding: 2rem;
  font-style: italic;
}

/* ── Cast Tab ──────────────────────────────── */

.cast-table-wrapper {
  overflow-x: auto;
}

.cast-table {
  width: 100%;
  border-collapse: collapse;

  th,
  td {
    padding: 0.75rem 1rem;
    text-align: left;
    border-bottom: 1px solid v.$border-color;
  }

  th {
    color: v.$text-secondary;
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    background: v.$surface-raised;
  }

  &__role {
    font-weight: 600;
    color: v.$text-color;
    text-transform: uppercase;
    font-size: 0.9rem;
  }

  &__actor {
    color: v.$text-secondary;
  }

  tbody tr:hover {
    background: v.$surface-raised;
  }
}

/* ── Responsive ────────────────────────────── */

@media (max-width: 900px) {
  .td-header {
    flex-direction: column;
  }

  .td-header__video {
    max-width: 100%;
  }

  .td-panels-wrapper {
    flex-direction: column;
  }

  .td-xml-panel--open {
    width: 100%;
    border-left-color: transparent;
    border-top: 1px solid v.$border-color;
  }
}
</style>
