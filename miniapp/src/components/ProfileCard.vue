<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Profile } from '../types'

const props = defineProps<{ profile: Profile }>()
const failed = ref(false)
const initials = computed(() =>
  [props.profile.firstName, props.profile.lastName]
    .map((name) => Array.from(name?.trim() || '')[0])
    .join('')
    .toLocaleUpperCase('ru-RU'),
)
const registration = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' })
</script>

<template>
  <article class="profile-card">
    <div class="avatar" aria-hidden="true">
      <img
        v-if="profile.photoUrl && !failed"
        :src="profile.photoUrl"
        referrerpolicy="no-referrer"
        alt=""
        @error="failed = true"
      />
      <template v-else>{{ initials }}</template>
    </div>
    <div class="identity">
      <h2 dir="auto">{{ profile.firstName }} {{ profile.lastName }}</h2>
      <span v-if="profile.username">@{{ profile.username }}</span>
      <small v-if="profile.createdAt"
        >В CarMemo с
        {{ registration.format(new Date(profile.createdAt)) }}</small
      >
    </div>
  </article>
</template>

<style scoped>
.profile-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 16px;
  background: linear-gradient(125deg, #2d2e33, #1d1d20);
  border: 1px solid #38383b;
  border-radius: 22px;
}
.avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: clamp(58px, 18vw, 78px);
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 50%;
  background: var(--accent);
  color: #171719;
  font-size: 24px;
  font-weight: 700;
}
img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  min-height: 0;
}
.identity {
  min-width: 0;
  overflow-wrap: anywhere;
}
h2 {
  margin: 0 0 3px;
  font-size: 21px;
}
span {
  color: #d7d8df;
  font-size: 15px;
}
small {
  display: block;
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 13px;
}
</style>
