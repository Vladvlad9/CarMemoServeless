<script setup lang="ts">
import ServiceHistory from './ServiceHistory.vue'
import { ref, watch } from 'vue'
import { api, errorText } from '../api'
import type { Vehicle, Reading, Cursor } from '../types'
import { km, dateFormat } from '../format'
defineProps<{ cars: Vehicle[] }>()
defineEmits<{ add: [] }>()
const view = defineModel<'mileage' | 'service'>('view', { required: true })
const selectedId = defineModel<number>()
const rows = ref<Reading[]>([])
const next = ref<Cursor | null>(null)
const loading = ref(false)
const error = ref('')
const sources = {
  initial: 'Начальный пробег',
  manual: 'Вручную',
  service: 'Обслуживание',
  bot: 'Через бота',
}
let revision = 0
async function load() {
  if (!selectedId.value) return
  const token = ++revision
  loading.value = true
  error.value = ''
  try {
    const result = await api.history(selectedId.value, next.value)
    if (token === revision) {
      rows.value.push(...result.entries)
      next.value = result.next
    }
  } catch (e) {
    if (token === revision) error.value = errorText(e)
  } finally {
    if (token === revision) loading.value = false
  }
}
watch(
  [selectedId, view],
  () => {
    rows.value = []
    next.value = null
    revision++
    if (view.value === 'mileage') load()
  },
  { immediate: true },
)
</script>
<template>
  <section id="history">
    <h1>История</h1>
    <template v-if="selectedId">
      <select
        id="historyCar"
        v-model="selectedId"
        :disabled="cars.length === 1"
        aria-label="Автомобиль"
      >
        <option v-for="car in cars" :key="car.id" :value="car.id">
          {{ car.brand }} {{ car.model }} · {{ car.year }}
        </option>
      </select>
      <div class="switcher">
        <button :aria-pressed="view === 'mileage'" @click="view = 'mileage'">
          Пробег
        </button>
        <button :aria-pressed="view === 'service'" @click="view = 'service'">
          Обслуживание
        </button>
      </div>
      <ServiceHistory
        v-if="view === 'service'"
        :vehicle-id="selectedId"
        :key="selectedId"
      />
      <template v-else>
        <ol id="readings">
          <li v-for="row in rows" :key="row.id">
            <b>{{ km(row.mileage) }}</b>
            <span v-if="row.delta !== null"
              >{{ row.delta > 0 ? '+' : '' }}{{ km(row.delta) }}</span
            >
            <small
              >{{ dateFormat.format(row.time * 1000) }} ·
              {{ sources[row.source] }}</small
            >
          </li>
        </ol>
        <p id="historyStatus" role="status">
          {{
            loading
              ? 'Загружаем показания…'
              : error || (!rows.length ? 'Показаний пока нет.' : '')
          }}
        </p>
        <button
          v-if="!loading && (next || error)"
          id="older"
          class="wide"
          @click="load"
        >
          {{ error ? 'Повторить' : 'Показать ещё' }}
        </button>
      </template>
    </template>
    <template v-else
      ><p>Добавьте автомобиль, чтобы начать записывать пробег.</p>
      <button class="primary wide add" id="historyAdd" @click="$emit('add')">
        ＋ Добавить автомобиль
      </button></template
    >
  </section>
</template>

<style scoped>
.switcher {
  display: flex;
  padding: 4px;
  background: var(--surface);
  border-radius: 16px;
  margin: 14px 0;
}
.switcher button {
  flex: 1;
  font-size: 14px;
  padding: 8px;
  min-height: 38px;
  color: var(--muted);
}
.switcher [aria-pressed='true'] {
  color: #101011;
  background: var(--accent);
}
</style>
