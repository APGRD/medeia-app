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
  <div class="transcription-text">
    <!-- Acts -->
    <div v-for="act in transcription?.acts" :key="act.id" class="act">
      <h2 v-if="act.heading" class="act__heading">{{ act.heading }}</h2>

      <!-- Direct utterances in the act (not inside scenes) -->
      <div v-if="act.utterances?.length" class="utterances">
        <div
          v-for="(u, i) in act.utterances"
          :key="`${act.id}-u-${i}`"
          class="utterance"
        >
          <span
            v-if="resolveTime(u.start) !== null"
            class="utterance__timestamp"
            @click="handleTimestampClick(resolveTime(u.start)!)"
            :title="`Jump to ${formatTimestamp(resolveTime(u.start)!)}`"
          >
            [{{ formatTimestamp(resolveTime(u.start)!) }}]
          </span>
            <span class="utterance__speaker">
              {{ u.role }}<template v-if="findActor(u.who)"> ({{ findActor(u.who) }})</template>:
            </span>
          <span class="utterance__text">{{ u.text }}</span>
        </div>
      </div>

      <!-- Scenes nested inside the act -->
      <div v-if="act.scenes?.length" class="scenes">
        <div v-for="scene in act.scenes" :key="scene.id" class="scene">
          <h3 v-if="scene.heading" class="scene__heading">
            Scene {{ scene.number }}: {{ scene.heading }}
          </h3>
          <div class="utterances">
            <div
              v-for="(u, i) in scene.utterances"
              :key="`${scene.id}-u-${i}`"
              class="utterance"
            >
                <span
                  v-if="resolveTime(u.start) !== null"
                  class="utterance__timestamp"
                  @click="handleTimestampClick(resolveTime(u.start)!)"
                  :title="`Jump to ${formatTimestamp(resolveTime(u.start)!)}`"
                >
                  [{{ formatTimestamp(resolveTime(u.start)!) }}]
                </span>
                <span class="utterance__speaker">
                  {{ u.role }}<template v-if="findActor(u.who)"> ({{ findActor(u.who) }})</template>:
                </span>
              <span class="utterance__text">{{ u.text }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Standalone scenes (directly under transcript, not inside any act) -->
    <div v-if="transcription?.scenes?.length" class="standalone-scenes">
      <div v-for="scene in transcription.scenes" :key="scene.id" class="scene">
        <h3 v-if="scene.heading" class="scene__heading">
          Scene {{ scene.number }}: {{ scene.heading }}
        </h3>
        <div class="utterances">
          <div
            v-for="(u, i) in scene.utterances"
            :key="`scene-${scene.id}-u-${i}`"
            class="utterance"
          >
            <span
              v-if="resolveTime(u.start) !== null"
              class="utterance__timestamp"
              @click="handleTimestampClick(resolveTime(u.start)!)"
              :title="`Jump to ${formatTimestamp(resolveTime(u.start)!)}`"
            >
              [{{ formatTimestamp(resolveTime(u.start)!) }}]
            </span>
            <span class="utterance__speaker">
              {{ u.role }}<template v-if="findActor(u.who)"> ({{ findActor(u.who) }})</template>:
            </span>
            <span class="utterance__text">{{ u.text }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Orphan utterances (outside any act/scene) -->
    <div v-if="transcription?.orphanUtterances?.length" class="orphan-utterances">
      <h2 class="act__heading">Other</h2>
      <div class="utterances">
        <div
          v-for="(u, i) in transcription.orphanUtterances"
          :key="`orphan-u-${i}`"
          class="utterance"
        >
            <span
              v-if="resolveTime(u.start) !== null"
              class="utterance__timestamp"
              @click="handleTimestampClick(resolveTime(u.start)!)"
              :title="`Jump to ${formatTimestamp(resolveTime(u.start)!)}`"
            >
              [{{ formatTimestamp(resolveTime(u.start)!) }}]
            </span>
            <span class="utterance__speaker">
              {{ u.role }}<template v-if="findActor(u.who)"> ({{ findActor(u.who) }})</template>:
            </span>
          <span class="utterance__text">{{ u.text }}</span>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="isEmpty" class="transcription-text__empty">
      <p>No transcription content available.</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Transcription } from '../types/transcription'

const props = defineProps<{
  transcription: Transcription | null
}>()

const emit = defineEmits<{
  'timestamp-click': [seconds: number]
}>()

// Build a lookup map from timeline IDs to seconds
const timelineLookup = computed<Map<string, number>>(() => {
  const map = new Map<string, number>()
  if (!props.transcription?.timeline) {
    return map
  }
  for (const entry of props.transcription.timeline) {
    if (entry.id && entry.interval) {
      map.set(entry.id, parseFloat(entry.interval))
    }
  }
  return map
})

// Build a lookup map from role references (#role_medea) to actor names
const actorLookup = computed<Map<string, string>>(() => {
  const map = new Map<string, string>()
  if (!props.transcription?.cast) {
    return map
  }
  for (const member of props.transcription.cast) {
    if (member.roleId && member.actor) {
      map.set(`#${member.roleId}`, member.actor)
    }
  }
  return map
})

const isEmpty = computed(() => {
  if (!props.transcription) {
    return true
  }
  const hasActs = props.transcription.acts?.some(
    act => act.utterances?.length > 0 || act.scenes?.some(s => s.utterances?.length > 0)
  )
  const hasScenes = props.transcription.scenes?.some(s => s.utterances?.length > 0)
  const hasOrphans = props.transcription.orphanUtterances?.length > 0
  return !hasActs && !hasScenes && !hasOrphans
})

/** Resolve a timeline reference like "#T12" to seconds */
function resolveTime(ref: string): number | null {
  if (!ref) {
    return null
  }
  const id = ref.replace(/^#/, '')
  const seconds = timelineLookup.value.get(id)
  return seconds !== undefined ? seconds : null
}

/** Find actor name for a role reference like "#role_medea" */
function findActor(who: string): string | null {
  if (!who) {
    return null
  }
  return actorLookup.value.get(who) || null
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

function handleTimestampClick(seconds: number) {
  emit('timestamp-click', seconds)
}
</script>

<style scoped lang="scss">
@use '../styles/variables' as v;
.transcription-text {
  line-height: 1.8;
  font-size: 1.1rem;
  color: #c9d1d9;
}

.act {
  margin-bottom: 2.5rem;

  &__heading {
    color: #e2e8f0;
    border-bottom: 2px solid #3a4249;
    padding-bottom: 0.5rem;
    margin-bottom: 1.25rem;
    font-size: 1.4rem;
  }
}

.scenes {
  margin-top: 1rem;
}

.scene {
  margin-bottom: 2rem;
  padding-left: 1rem;
  border-left: 3px solid #3a4249;

  &__heading {
    color: #3498db;
    font-size: 1.15rem;
    margin-bottom: 0.75rem;
  }
}

.utterance {
  margin-bottom: 0.75rem;

  &__timestamp {
    display: inline-block;
    color: #3498db;
    font-weight: bold;
    cursor: pointer;
    margin-right: 0.5rem;
    font-family: monospace;
    font-size: 0.9rem;

    &:hover {
      text-decoration: underline;
      color: #5dade2;
    }
  }

  &__speaker {
    display: inline-block;
    color: #e2e8f0;
    margin-right: 0.5rem;
    text-transform: uppercase;
    border-radius: 2px;
    background: v.$surface-raised;
    font-size: 0.95rem;
    padding: 0.25rem 0.5rem;
    margin-right: 0.5rem;
  }

  &__text {
    display: inline;
    font-family: Georgia, 'Times New Roman', serif;
  }
}

.orphan-utterances {
  margin-top: 2rem;
  padding-top: 1rem;
  border-top: 1px dashed #3a4249;
}

.transcription-text__empty {
  text-align: center;
  color: #6b7785;
  padding: 2rem;
  font-style: italic;
}
</style>
