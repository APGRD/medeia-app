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
  <div class="home">
    <div class="container">
      <h3 class="ms-2 mt-4">Media Encoding Initiative for Archives</h3>

      <div class="home__grid">
        <div class="card">
          <h4>Recordings</h4>
          <p>Browse and view video recordings of performances</p>
          <router-link to="/recordings" class="btn">
            View Recordings
          </router-link>
        </div>

        <div class="card">
          <h4>Transcriptions</h4>
          <p>Explore TEI XML encoded transcriptions</p>
          <router-link to="/transcriptions" class="btn">
            View Transcriptions
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Home page component
</script>

<style scoped lang="scss">
.home {

  .subtitle {
    font-size: 1rem;
    color: #8899a6;
    margin-bottom: 3rem;
  }

  h4 {
    font-size: 16px;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
    margin-top: 2rem;

    .card {

      h2, h4 {
        color: #e2e8f0;
      }

      p {
        margin-bottom: 1.5rem;
        color: #8899a6;
      }

      .btn {
        display: inline-block;
        text-decoration: none;
      }
    }
  }
}
</style>
