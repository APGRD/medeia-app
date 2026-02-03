/*
 * APGRD MedEIA web application, for search, browsing and analysis of video recordings and their TEI transcriptions
 * Copyright (C) 2026 APGRD
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 *
 *
 */

import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import Home from '../views/Home.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: Home
  },
  {
    path: '/recordings',
    name: 'Recordings',
    component: () => import('../views/Recordings.vue')
  },
  {
    path: '/recording/:mediaId',
    name: 'RecordingDetail',
    component: () => import('../views/RecordingDetail.vue')
  },
  {
    path: '/transcriptions',
    name: 'Transcriptions',
    component: () => import('../views/Transcriptions.vue')
  },
  {
    path: '/transcription/:id',
    name: 'TranscriptionDetail',
    component: () => import('../views/TranscriptionDetail.vue')
  },
  {
    path: '/transcription/:id/timeline',
    name: 'TranscriptionTimeline',
    component: () => import('../views/TranscriptionTimeline.vue')
  }
]

const router = createRouter({
  history: createWebHistory('/research/medeia/'),
  routes
})

export default router
