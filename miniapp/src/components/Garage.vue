<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import type { Mode, Vehicle, Photo } from '../types'
import { km } from '../format'
import { api } from '../api'
import { photoUrl } from '../photo'
import Icon from './Icon.vue'
import Credit from './Credit.vue'

const props = defineProps<{ car?: Vehicle; photo?: Photo }>()
const emit = defineEmits<{
  edit: [mode: Mode]
  loaded: [id: number, photo: Photo]
}>()
const loading = ref(false)
const failed = ref(false)
const cards = [
  ['oil', 'Масло'],
  ['filter', 'Фильтр'],
  ['brake', 'Колодки'],
] as const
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
onMounted(load)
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
      <h2>До замены</h2>
      <div class="cards">
        <div v-for="[icon, name] in cards" :key="icon" class="card">
          <Icon :name="icon" />{{ name }}
          <div class="ring"><b>—</b>км</div>
        </div>
      </div>
      <small
        >Интервалы появятся после добавления записей об обслуживании.</small
      >
    </div>
  </section>
</template>
