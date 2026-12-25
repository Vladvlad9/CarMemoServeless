<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import type { Mode, Vehicle, Photo } from '../types'
import { km } from '../format'
import { settings } from '../preferences'
import { call } from '../api'
import { api } from '../api'
import { photoUrl } from '../photo'
import Icon from './Icon.vue'
import ServiceIntervals from './ServiceIntervals.vue'
import Credit from './Credit.vue'

const props = defineProps<{ car?: Vehicle; photo?: Photo }>()
const emit = defineEmits<{
  parts: []
  edit: [mode: Mode]
  loaded: [id: number, photo: Photo]
}>()
const loading = ref(false)
const failed = ref(false)
let active = true
async function load() {
  const id = props.car?.id
  if (!id || props.photo) return
  loading.value = true
  failed.value = false
  try {
    const result = await api.photo(id)
    if (active) emit('loaded', id, result)
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
const notices = ref<string[]>([])
onMounted(async () => {
  load()
  if (!props.car || !settings.enabled) return
  const id = props.car.id
  try {
    const result = await call<{ items: { vehicleId: number; text: string }[] }>(
      'preferences',
      { action: 'reminders' },
    )
    if (active)
      notices.value = result.items
        .filter((i) => i.vehicleId === id)
        .map((i) => i.text)
  } catch {
    /* The garage remains usable offline. */
  }
})
onUnmounted(() => {
  active = false
})
</script>
<template>
  <section id="garage">
    <div class="hero">
      <img
        id="hero"
        :src="photo?.data ? photoUrl(photo.data) : '/car.png'"
        :class="{ custom: !!photo?.data }"
        alt=""
        width="1942"
        height="809"
      />
      <button
        v-if="car"
        id="photoEdit"
        :disabled="loading"
        @click="failed ? load() : emit('edit', 'photo')"
      >
        {{
          loading
            ? 'Загрузка…'
            : failed
              ? 'Повторить'
              : photo?.data
                ? 'Изменить фото'
                : '＋ Фото'
        }}
      </button>
    </div>
    <Credit id="heroCredit" :credit="photo?.credit" />
    <small v-if="failed" id="photoNotice" role="status"
      >Не удалось загрузить фото.</small
    >
    <div v-if="!car" id="empty">
      <h1>Ваш первый автомобиль</h1>
      <p>Добавьте машину, чтобы вести учёт пробега в CarMemo.</p>
      <button class="primary wide add" @click="emit('edit', 'add')">
        ＋ Добавить автомобиль
      </button>
    </div>
    <div v-else id="vehicle">
      <header>
        <button id="choose" @click="emit('edit', 'choose')">
          <span>{{ car.brand }} {{ car.model }}</span> ›
        </button>
        <button id="update" class="primary" @click="emit('edit', 'update')">
          <Icon name="refresh" />Обновить
        </button>
      </header>
      <div id="km">{{ km(car.mileage) }}</div>
      <button style="width: 100%; margin: 12px 0" @click="emit('parts')">
        <Icon name="cart" />Списки запчастей
      </button>
      <aside v-if="notices.length" class="notices">
        <b>Напоминания</b>
        <div v-for="(n, i) in notices" :key="i">{{ n }}</div>
      </aside>
      <ServiceIntervals :car="car" />
    </div>
  </section>
</template>
<style scoped>
.notices {
  background: var(--surface);
  padding: 14px 16px;
  border-radius: 16px;
  line-height: 1.55;
  font-size: 14px;
}
.notices b {
  color: var(--accent);
}
</style>
