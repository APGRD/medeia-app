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
  <div class="synced-viewer">
    <div class="synced-viewer__video">
      <VideoPlayer
        ref="videoPlayer"
        :src="recording.videoUrl"
        :poster="recording.thumbnailUrl"
        @timeupdate="handleVideoTimeUpdate"
      />
    </div>
    
    <div class="synced-viewer__transcription">
      <h2>Transcription</h2>
      <TranscriptionText
        :transcription="transcription"
        @timestamp-click="handleTimestampClick"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import VideoPlayer from './VideoPlayer.vue'
import TranscriptionText from './TranscriptionText.vue'
import type { Transcription } from '../types/transcription'

const props = defineProps<{
  recording: Record<string, any>
  transcription: Transcription | null
}>()

const videoPlayer = ref<InstanceType<typeof VideoPlayer> | null>(null)
const currentVideoTime = ref<number>(0)

const handleVideoTimeUpdate = (time: number) => {
  currentVideoTime.value = time
  // Optional: Auto-scroll transcription to current timestamp
  // highlightCurrentSegment(time)
}

const handleTimestampClick = (timestamp: number) => {
  // Seek video to clicked timestamp
  if (videoPlayer.value) {
    videoPlayer.value.seekTo(timestamp)
    videoPlayer.value.play()
  }
}
</script>

<style scoped lang="scss">
.synced-viewer {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2rem;
  
  @media (max-width: 1024px) {
    grid-template-columns: 1fr;
  }
  
  &__video {
    position: sticky;
    top: 2rem;
    align-self: start;
  }
  
  &__transcription {
    h2 {
      margin-bottom: 1.5rem;
      color: #e2e8f0;
    }
  }
}
</style>
