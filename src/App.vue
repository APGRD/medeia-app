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
  <div id="app">
    <nav class="navbar">
      <div class="container navbar__content">
        <div>
            <router-link to="/" class="navbar__brand">
              APGRD MedEIA
            </router-link>
            <span class="ms-4">
                <a href="/research" class="navbar__link">
              APGRD Research
            </a>
            </span>
        </div>
        <div class="navbar__links">
          <router-link to="/recordings" class="navbar__link">Recordings</router-link>
          <router-link to="/transcriptions" class="navbar__link">Transcriptions</router-link>
        </div>
      </div>
    </nav>

    <main>
      <router-view />
    </main>

    <footer class="footer">
      <div class="container">
        <p>&copy; 2026 APGRD MedEIA. All rights reserved.</p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
// Main App component
const baseUrl = import.meta.env.BASE_URL
</script>

<style lang="scss">
.navbar {
  background-color: #161c22;
  color: #e2e8f0;
  padding: 0;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.06);
  border-bottom: 1px solid #2a3240;

  &__content {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  &__brand {
    font-size: 1.5rem;
    font-weight: bold;
    color: #e2e8f0;
    text-decoration: none;

    &:hover {
      color: #3498db;
    }
  }

  &__links {
    display: flex;
    gap: 2rem;
  }

  &__link {
    color: #a0aab4;
    text-decoration: none;
    transition: color 0.3s;

    &:hover,
    &.router-link-active {
      color: #3498db;
    }
  }
}

main {
  min-height: calc(100vh - 240px);
}

.footer {
  background-color: #161c22;
  color: #6b7785;
  padding: 2rem 0;
  margin-top: 3rem;
  text-align: center;
  border-top: 1px solid #2a3240;
}
</style>
