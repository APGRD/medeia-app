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
  <div class="video-player-container">
    <video 
      ref="videoRef"
      :src="src"
      :poster="poster"
      controls
      @timeupdate="handleTimeUpdate"
      @play="handlePlay"
      @pause="handlePause"
      @ended="handleEnded"
    >
      Your browser does not support the video tag.
    </video>
    
    <div v-if="showTimestamp" class="video-timestamp">
      {{ currentTimeFormatted }} / {{ durationFormatted }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

const props = defineProps({
  src: {
    type: String,
    required: true
  },
  poster: {
    type: String,
    default: ''
  },
  showTimestamp: {
    type: Boolean,
    default: true
  },
  syncToTimestamp: {
    type: Number,
    default: null
  }
})

const emit = defineEmits(['timeupdate', 'play', 'pause', 'ended'])

const videoRef = ref<HTMLVideoElement | null>(null)
const currentTime = ref<number>(0)
const duration = ref<number>(0)

const formatTime = (seconds: number): string => {
  if (!seconds || isNaN(seconds)) {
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

const currentTimeFormatted = computed(() => formatTime(currentTime.value))
const durationFormatted = computed(() => formatTime(duration.value))

const handleTimeUpdate = (event: Event) => {
  const target = event.target as HTMLVideoElement
  currentTime.value = target.currentTime
  emit('timeupdate', currentTime.value)
}

const handlePlay = () => {
  emit('play')
}

const handlePause = () => {
  emit('pause')
}

const handleEnded = () => {
  emit('ended')
}

const seekTo = (time: number) => {
  if (videoRef.value) {
    videoRef.value.currentTime = time
  }
}

const play = () => {
  if (videoRef.value) {
    videoRef.value.play()
  }
}

const pause = () => {
  if (videoRef.value) {
    videoRef.value.pause()
  }
}

// Watch for external timestamp sync (e.g., clicking timestamps in transcription)
onMounted(() => {
  if (videoRef.value) {
    duration.value = videoRef.value.duration
    videoRef.value.addEventListener('loadedmetadata', () => {
      if (videoRef.value) {
        duration.value = videoRef.value.duration
      }
    })
  }
  
  if (props.syncToTimestamp !== null) {
    seekTo(props.syncToTimestamp)
  }
})

// Expose methods for parent components
defineExpose({
  seekTo,
  play,
  pause,
  currentTime,
  duration,
  videoRef
})
</script>

<style scoped lang="scss">
.video-player-container {
  position: relative;
  width: 100%;
  max-width: 100%;
  
  video {
    width: 100%;
    height: auto;
    border-radius: 8px;
    background-color: #000;
  }
}

.video-timestamp {
  position: absolute;
  bottom: 60px;
  right: 10px;
  background-color: rgba(0, 0, 0, 0.7);
  color: white;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.875rem;
  font-family: monospace;
}
</style>
