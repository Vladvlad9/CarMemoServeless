<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api, telegram, errorText } from './api'
import type { Profile, Vehicle, Photo, Mode, Tab, Inventory } from './types'

import AddSheet from './components/AddSheet.vue'
import Parts from './components/Parts.vue'
import Expenses from './components/Expenses.vue'
import Garage from './components/Garage.vue'
import History from './components/History.vue'
import MyGarage from './components/MyGarage.vue'
import { apply } from './preferences'
import ProfileSections from './components/ProfileSections.vue'
import ProfileCard from './components/ProfileCard.vue'
import Admin from './components/Admin.vue'
import VehicleDialog from './components/VehicleDialog.vue'
import Icon from './components/Icon.vue'

const garagePanel = ref<InstanceType<typeof MyGarage>>()
const profile = ref<Profile>()
const cars = ref<Vehicle[]>([])
const archived = ref<Vehicle[]>([])
const managed = ref<Vehicle>()
function inventory(data: Inventory, primary = false) {
  cars.value = data.cars
  archived.value = data.archived
  if (primary || !selected.value) selectedId.value = cars.value[0]?.id
}
const selectedId = ref<number>()
const selected = computed(() =>
  cars.value.find((car) => car.id === selectedId.value),
)
const photos = ref(new Map<number, Photo>())
const sheet = ref<'menu' | 'service' | 'expense'>()
const historyView = ref<'mileage' | 'service'>('mileage')
const savedCount = ref(0)
const confirmed = ref(false)
let confirmationTimer: ReturnType<typeof setTimeout>
const confirmation = ref('')
function saved(vehicleId: number) {
  const expense = sheet.value === 'expense'
  confirmation.value = expense ? 'Расход сохранён' : 'Обслуживание сохранено'
  sheet.value = undefined
  selectedId.value = vehicleId
  if (!expense) historyView.value = 'service'
  savedCount.value++
  navigate(expense ? 'expenses' : 'history')
  confirmed.value = true
  clearTimeout(confirmationTimer)
  confirmationTimer = setTimeout(() => {
    confirmed.value = false
  }, 3000)
}
const mode = ref<Mode>()
const tab = ref<Tab>('garage')
const title = ref('')
const message = ref('')
const retry = ref(false)
const tabs = [
  ['garage', 'car', 'Гараж'],
  ['history', 'clock', 'История'],
  ['add', 'plus', 'Добавить'],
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
    inventory(await api.list())
    apply(user.settings)
    profile.value = user
  } catch (e) {
    title.value = 'Не удалось открыть приложение'
    message.value = errorText(e)
    retry.value = true
  }
}

function navigate(target: Tab) {
  confirmed.value = false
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
        @parts="navigate('parts')"
        @edit="mode = $event"
        @loaded="(id, photo) => photos.set(id, photo)"
      />
      <Parts
        v-else-if="tab === 'parts' && selected"
        :key="selected.id"
        :car="selected"
        @back="navigate('garage')"
      />
      <History
        v-else-if="tab === 'history'"
        :key="savedCount"
        v-model:view="historyView"
        v-model="selectedId"
        :cars="cars"
        @add="mode = 'add'"
      />
      <Expenses
        v-else-if="tab === 'expenses'"
        :key="savedCount"
        v-model="selectedId"
        :cars="cars"
        @expense="sheet = 'expense'"
        @add="mode = 'add'"
      />
      <section v-else id="profile">
        <h1>Профиль</h1>
        <ProfileCard :profile="profile" />
        <MyGarage
          ref="garagePanel"
          :cars="cars"
          :archived="archived"
          @add="mode = 'add'"
          @select="select"
          @inventory="inventory"
          @manage="
            (car, action) => {
              managed = car
              mode = action
            }
          "
        />
        <ProfileSections
          :cars="cars"
          :archived="archived"
          @archive="garagePanel?.showArchive()"
        />
        <Admin v-if="profile.isAdmin" />
      </section>
      <div v-if="confirmed" class="confirmation" role="status">
        {{ confirmation }}
      </div>
      <nav id="tabs">
        <template v-for="[target, icon, label] in tabs" :key="target">
          <button
            v-if="target === 'add'"
            class="primary add"
            :aria-label="label"
            @click="sheet = 'menu'"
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

  <AddSheet
    v-if="sheet"
    :key="sheet"
    :page="sheet"
    :cars="cars"
    :car="selected"
    @close="sheet = undefined"
    @expense="sheet = 'expense'"
    @service="sheet = 'service'"
    @parts="
      () => {
        sheet = undefined
        navigate('parts')
      }
    "
    @saved="saved"
    @vehicle="
      (action) => {
        sheet = undefined
        mode = action
      }
    "
  />
  <VehicleDialog
    v-if="mode"
    :mode="mode"
    :cars="cars"
    :car="managed ?? selected"
    :photo="
      managed ? photos.get(managed.id) : selected && photos.get(selected.id)
    "
    @close="
      () => {
        mode = undefined
        managed = undefined
      }
    "
    @select="select"
    @updated="
      (car) => (cars = cars.map((item) => (item.id === car.id ? car : item)))
    "
    @photo="(id, photo) => photos.set(id, photo)"
  />
</template>

<style scoped>
.confirmation {
  position: fixed;
  bottom: calc(96px + var(--bottom));
  left: 50%;
  transform: translateX(-50%);
  background: var(--accent);
  color: #101011;
  border-radius: 24px;
  padding: 10px 18px;
  font-size: 14px;
  white-space: nowrap;
  pointer-events: none;
}
</style>
