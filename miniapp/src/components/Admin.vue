<script setup lang="ts">
import { ref } from 'vue'
import type { UserPage } from '../types'
import { api, errorText } from '../api'
import { dateFormat } from '../format'
const users = ref<UserPage>()
const page = ref(1)
const loading = ref(false)
const error = ref('')
let request = 0
async function load(target: number) {
  const token = ++request
  users.value = undefined
  loading.value = true
  error.value = ''
  try {
    const data = await api.users(target)
    if (token === request) {
      users.value = data
      page.value = target
    }
  } catch (e) {
    if (token === request) error.value = errorText(e)
  } finally {
    if (token === request) loading.value = false
  }
}
function toggle(event: Event) {
  if ((event.target as HTMLDetailsElement).open) load(1)
  else {
    request++
    users.value = undefined
  }
}
</script>
<template>
  <details @toggle="toggle">
    <summary>Админ-панель</summary>
    <header>
      <h2>
        Пользователи <strong id="total">{{ users?.total }}</strong>
      </h2>
      <button id="refresh" :disabled="loading" @click="load(1)">
        Обновить
      </button>
    </header>
    <div id="notice" role="status">
      {{
        loading
          ? 'Загружаем список…'
          : error || (users?.total === 0 ? 'Регистраций пока нет.' : '')
      }}
    </div>
    <ul>
      <li v-for="user in users?.rows" :key="user.telegramId">
        <bdi>{{ user.firstName }} {{ user.lastName }}</bdi>
        <small
          >{{ user.username ? '@' + user.username + ' · ' : '' }}ID
          {{ user.telegramId }}</small
        >
        <small
          >Регистрация ·
          {{ dateFormat.format(new Date(user.createdAt)) }}</small
        >
      </li>
    </ul>
    <nav v-if="users && users.pages > 1" aria-label="Страницы пользователей">
      <button id="prev" :disabled="page === 1" @click="load(page - 1)">
        Назад
      </button>
      <span id="page">{{ page }} из {{ users.pages }}</span>
      <button id="next" :disabled="page >= users.pages" @click="load(page + 1)">
        Далее
      </button>
    </nav>
  </details>
</template>
