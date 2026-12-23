<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api, telegram, errorText } from './api'
import type { Profile, Vehicle, Photo, Mode, Tab } from './types'

import Garage from './components/Garage.vue'
import History from './components/History.vue'
import Admin from './components/Admin.vue'
import VehicleDialog from './components/VehicleDialog.vue'
import Icon from './components/Icon.vue'

const profile = ref<Profile>()
const cars = ref<Vehicle[]>([])
const selectedId = ref<number>()
const selected = computed(() =>
  cars.value.find((car) => car.id === selectedId.value),
)
const photos = ref(new Map<number, Photo>())
const mode = ref<Mode>()
const tab = ref<Tab>('garage')
const title = ref('')
const message = ref('')
const retry = ref(false)
const tabs = [
  ['garage', 'car', 'Гараж'],
  ['history', 'clock', 'История'],
  ['add', 'plus', 'Добавить автомобиль'],
  ['expenses', 'coins', 'Расходы'],
  ['profile', 'person', 'Профиль'],
] as const

async function start() {
  retry.value = false
  if (!telegram?.initData || !telegram.Serverless?.call) {
    title.value = 'Откройте CarMemo в Telegram'
    message.value =
      'Если приложение уже открыто в Telegram, обновите Telegram и попробуйте снова.'
    return
  }
  title.value = 'Открываем профиль…'
  message.value = ''
  try {
    const user = await api.profile()
    title.value = 'Открываем гараж…'
    cars.value = (await api.list()).cars
    selectedId.value = cars.value[0]?.id
    profile.value = user
  } catch (e) {
    title.value = 'Не удалось открыть приложение'
    message.value = errorText(e)
    retry.value = true
  }
}

function navigate(target: Tab) {
  tab.value = target
  window.scrollTo(0, 0)
}

function select(car: Vehicle) {
  if (!cars.value.some((item) => item.id === car.id)) {
    cars.value.push(car)
    photos.value.set(car.id, { data: null, credit: null })
  }
  selectedId.value = car.id
  navigate('garage')
}

onMounted(() => {
  telegram?.ready()
  start()
})

</script>
<template>
  <main>
    <header class="brand">
      CarMemo<button
        v-if="profile"
        id="settings"
        aria-label="Профиль"
        @click="navigate('profile')"
      >
        <Icon name="settings" />
      </button>
    </header>
    <section v-if="!profile" id="loading" role="status">
      <h1>{{ title }}</h1>
      <p>{{ message }}</p>
      <button v-if="retry" id="retry" @click="start">Повторить</button>
    </section>
    <template v-else>
      <Garage
        v-if="tab === 'garage'"
        :key="selectedId"
        :car="selected"
        :photo="selected && photos.get(selected.id)"
        @edit="mode = $event"
        @loaded="(id, photo) => photos.set(id, photo)"
      />
      <History
        v-else-if="tab === 'history'"
        v-model="selectedId"
        :cars="cars"
        @add="mode = 'add'"
      />
      <section v-else-if="tab === 'expenses'" id="expenses">
        <h1>Расходы</h1>
        <p>Расходов пока нет.</p>
      </section>
      <section v-else id="profile">
        <h1>{{ profile.firstName }}</h1>
        <button class="wide add" @click="mode = 'add'">
          ＋ Добавить автомобиль
        </button>
        <Admin v-if="profile.isAdmin" />
      </section>
      <nav id="tabs">
        <template v-for="[target, icon, label] in tabs" :key="target">
          <button
            v-if="target === 'add'"
            class="primary add"
            :aria-label="label"
            @click="mode = 'add'"
          >
            <Icon name="plus" />
          </button>
          <button
            v-else
            :data-tab="target"
            :aria-current="target === tab ? 'page' : undefined"
            @click="navigate(target)"
          >
            <Icon :name="icon" />{{ label }}
          </button>
        </template>
      </nav>
    </template>
  </main>

  <VehicleDialog
    v-if="mode"
    :mode="mode"
    :cars="cars"
    :car="selected"
    :photo="selected && photos.get(selected.id)"
    @close="mode = undefined"
    @select="select"
    @updated="
      (car) => (cars = cars.map((item) => (item.id === car.id ? car : item)))
    "
    @photo="(id, photo) => photos.set(id, photo)"
  />
</template>
