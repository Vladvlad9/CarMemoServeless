<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { api, errorText } from '../api'
import { km } from '../format'
import type { ServiceRecord, ServiceCursor } from '../types'
const props = defineProps<{ vehicleId: number }>()
const rows = ref<ServiceRecord[]>([])
const next = ref<ServiceCursor | null>(null)
const loading = ref(false)
const error = ref('')
const categories = ref(new Map<number, string>())
const price = (amount: number, currency: string | null) =>
  (amount / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2 }) +
  ' ' +
  currency
async function load() {
  loading.value = true
  error.value = ''
  try {
    const result = await api.serviceRecords(props.vehicleId, {
      before: next.value,
    })
    rows.value.push(...result.records)
    next.value = result.next
  } catch (e) {
    error.value = errorText(e)
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  load()
  api
    .serviceCategories()
    .then(({ categories: list }) => {
      categories.value = new Map(list.map((item) => [item.id, item.name]))
    })
    .catch(() => {
      /* The records remain available without category labels. */
    })
})
</script>
<template>
  <ul id="services">
    <li v-for="row in rows" :key="row.id">
      <small
        >{{ row.serviceDate.split('-').reverse().join('.') }} ·
        {{ km(row.mileage) }}</small
      >
      <h2>{{ row.title }}</h2>
      <small>{{ categories.get(row.categoryId) }}</small>
      <p v-if="row.notes">{{ row.notes }}</p>
      <div v-for="part in row.purchasedParts" :key="part.id">
        {{ part.name }} · {{ part.quantityMilli / 1000 }} {{ part.unit
        }}<small>Из списка «{{ part.listName }}»</small>
      </div>
      <div v-if="row.partsCost != null">
        Детали · {{ price(row.partsCost, row.currency) }}
      </div>
      <div v-if="row.laborCost != null">
        Работа · {{ price(row.laborCost, row.currency) }}
      </div>
      <div v-if="row.intervalKm">Интервал · {{ km(row.intervalKm) }}</div>
      <div v-if="row.intervalMonths">
        Интервал · {{ row.intervalMonths }} мес.
      </div>
    </li>
  </ul>
  <p role="status">
    {{
      loading
        ? 'Загружаем записи…'
        : error || (!rows.length ? 'Записей об обслуживании пока нет.' : '')
    }}
  </p>
  <button v-if="!loading && (next || error)" class="wide" @click="load">
    {{ error ? 'Повторить' : 'Показать ещё' }}
  </button>
</template>
<style scoped>
small {
  margin: 0;
}
h2 {
  font-size: 18px;
  margin: 6px 0 2px;
}
li div {
  margin-top: 8px;
  font-size: 14px;
}
p {
  white-space: pre-wrap;
}
</style>
