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
  <div class="recordings">
    <div class="container">
      <h4>Recordings</h4>

      <WiseSearchBar />

      <div v-if="store.loading" class="recordings__loading">
        <i class="pi pi-spin pi-spinner" style="font-size: 1.5rem"></i>
        <span>{{ store.isHomePage ? 'Loading featured videos...' : 'Searching...' }}</span>
      </div>

      <div v-if="store.error" class="recordings__error">
        <i class="pi pi-exclamation-triangle"></i>
        {{ store.error }}
      </div>

      <WiseSearchResults @select="openModal" />

      <WiseVideoModal
        :segment="selectedSegment"
        :featureExtractorId="store.featureExtractorId"
        @close="selectedSegment = null"
        @findSimilar="handleFindSimilar"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useWiseSearchStore } from '@/stores/wiseSearch'
import type { ProcessedVideoSegment, ProcessedVectorInfo } from '@/types/wise'
import WiseSearchBar from '@/components/wise/WiseSearchBar.vue'
import WiseSearchResults from '@/components/wise/WiseSearchResults.vue'
import WiseVideoModal from '@/components/wise/WiseVideoModal.vue'

const store = useWiseSearchStore()
const selectedSegment = ref<ProcessedVideoSegment | null>(null)

function openModal(segment: ProcessedVideoSegment) {
  selectedSegment.value = segment
}

async function handleFindSimilar(vector: ProcessedVectorInfo) {
  selectedSegment.value = null
  await store.findSimilar(vector)
}

onMounted(async () => {
  const hasPendingQueries = store.queries.length > 0
  await store.fetchProjectInfo()
  if (hasPendingQueries) {
    await store.performSearch()
  } else {
    await store.fetchFeatured()
  }
})
</script>

<style scoped lang="scss">
@use '@/styles/variables' as v;

.recordings {
  padding: 2rem 0;

  h1 {
    margin-bottom: 1.5rem;
  }

  h4 {
    font-size: 16px;
  }

  &__loading {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 2rem;
    justify-content: center;
    color: v.$text-secondary;
  }

  &__error {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 1rem;
    background: rgba(v.$error-color, 0.1);
    border: 1px solid rgba(v.$error-color, 0.3);
    border-radius: 8px;
    color: v.$error-color;
    margin-bottom: 1rem;
  }
}
</style>
