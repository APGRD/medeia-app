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
  <svg
    v-if="boxes.length > 0"
    class="bbox-overlay"
    viewBox="0 0 100 100"
    preserveAspectRatio="none"
  >
    <rect
      v-for="box in boxes"
      :key="box.key"
      :x="box.x"
      :y="box.y"
      :width="box.w"
      :height="box.h"
      :class="['bbox-rect', { 'bbox-rect--primary': box.isPrimary }]"
      @click.stop="box.vector && emit('findSimilar', box.vector)"
    >
      <title v-if="box.label">{{ box.label }}</title>
    </rect>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ProcessedVectorInfo, ProcessedVideoSegment } from '@/types/wise'
import { isWithBBox, isResult, isVideoSegment } from '@/types/wise'

const props = defineProps<{
  imageDetails: ProcessedVectorInfo
  isModalView?: boolean
  featureExtractorId: string
}>()

const emit = defineEmits<{
  findSimilar: [vector: ProcessedVectorInfo]
}>()

interface BoxData {
  key: string
  x: number
  y: number
  w: number
  h: number
  isPrimary: boolean
  label: string
  vector: ProcessedVectorInfo | null
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}

const boxes = computed<BoxData[]>(() => {
  const result: BoxData[] = []
  const details = props.imageDetails

  if (!isWithBBox(details)) {
    return result
  }

  const isInsightFace = props.featureExtractorId.includes('insightface')

  if (isInsightFace) {
    const b = details.bbox
    result.push({
      key: `${details.media_id}-${details.vector_id}`,
      x: clamp01(b.x) * 100,
      y: clamp01(b.y) * 100,
      w: clamp01(b.w) * 100,
      h: clamp01(b.h) * 100,
      isPrimary: true,
      label: isResult(details) ? `Similarity: ${details.distance.toFixed(2)}` : '',
      vector: details,
    })
  } else {
    // For OWLv2 or other models: show all bboxes from the same frame
    const mediaInfo = details.mediaInfo as any
    if (mediaInfo?.vectors) {
      let vectors = [...mediaInfo.vectors] as ProcessedVectorInfo[]
      if (isVideoSegment(details) && vectors.every(v => isVideoSegment(v))) {
        vectors = vectors.filter(
          v => (v as ProcessedVideoSegment).thumbnail_ts === (details as ProcessedVideoSegment).thumbnail_ts
        )
      }
      vectors
        .filter(isWithBBox)
        .sort((a, b) => b.bbox!.w * b.bbox!.h - a.bbox!.w * a.bbox!.h)
        .forEach(vec => {
          const b = vec.bbox!
          result.push({
            key: `${vec.media_id}-${vec.vector_id}`,
            x: clamp01(b.x) * 100,
            y: clamp01(b.y) * 100,
            w: clamp01(b.w) * 100,
            h: clamp01(b.h) * 100,
            isPrimary: true,
            label: isResult(vec) ? `Similarity: ${(vec as any).distance.toFixed(2)}` : '',
            vector: vec,
          })
        })
    }
  }

  // Related vectors (shown in modal only)
  if (props.isModalView && details.related_vectors) {
    for (const vec of details.related_vectors) {
      if (isWithBBox(vec)) {
        const b = vec.bbox!
        result.push({
          key: `rel-${vec.media_id}-${vec.vector_id}`,
          x: clamp01(b.x) * 100,
          y: clamp01(b.y) * 100,
          w: clamp01(b.w) * 100,
          h: clamp01(b.h) * 100,
          isPrimary: false,
          label: '',
          vector: vec,
        })
      }
    }
  }

  return result
})
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;

.bbox-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.bbox-rect {
  fill: none;
  stroke: rgba(255, 255, 255, 0.8);
  stroke-width: 0.7;
  pointer-events: all;
  cursor: pointer;
  transition: stroke 0.15s;

  &--primary {
    stroke: rgba(v.$primary-color, 0.8);
    stroke-width: 0.7;
  }

  &:hover {
    stroke: v.$primary-color;
    stroke-width: 1;
  }
}
</style>
