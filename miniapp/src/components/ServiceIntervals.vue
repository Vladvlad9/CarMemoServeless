<script setup lang="ts">
import { settings } from '../preferences'
import { computed, ref, watch } from 'vue'
import { api } from '../api'
import { km } from '../format'
import type { ServiceInterval, Vehicle } from '../types'
import Icon from './Icon.vue'

const props = defineProps<{ car: Vehicle }>()
const intervals = ref<ServiceInterval[]>([])
const loading = ref(false)
const failed = ref(false)
const expanded = ref(false)
const icons: Record<string, 'oil' | 'filter' | 'brake' | 'wrench'> = {
  fluids: 'oil',
  filters: 'filter',
  brakes: 'brake',
}

async function load() {
  const id = props.car.id
  loading.value = true
  failed.value = false
  try {
    const result = await api.serviceIntervals(id)
    if (props.car.id === id) intervals.value = result.intervals
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
watch(() => props.car.id, load, { immediate: true })

const cards = computed(() =>
  intervals.value
    .map((item) => {
      const due = item.mileage + item.intervalKm
      const remaining = due - props.car.mileage
      const stale = props.car.mileage < item.mileage
      const percent = Math.max(
        0,
        Math.min(100, (100 * remaining) / item.intervalKm),
      )
      return { ...item, due, remaining, stale, percent }
    })
    .sort((a, b) => a.remaining - b.remaining),
)
</script>

<template>
  <h2>До замены</h2>
  <small v-if="loading" role="status">Загружаем интервалы…</small>
  <div v-else-if="failed">
    <small role="alert">Не удалось загрузить интервалы.</small>
    <button class="wide" @click="load">Повторить</button>
  </div>
  <small v-else-if="!cards.length"
    >Добавьте обслуживание через «＋» и укажите интервал в километрах в разделе
    «Следующая замена».</small
  >
  <template v-else>
    <div class="cards" :style="{ '--columns': Math.min(cards.length, 3) }">
      <article
        v-for="card in expanded ? cards : cards.slice(0, 3)"
        :key="card.id"
        class="card"
        :class="{
          due: card.remaining <= 0,
          soon:
            card.remaining > 0 && card.remaining <= settings.km && !card.stale,
        }"
      >
        <Icon :name="icons[card.category] ?? 'wrench'" />
        <b class="title">{{ card.title }}</b>
        <div class="ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="45" stroke="#424246" />
            <circle
              v-if="!card.stale && card.percent > 0"
              cx="50"
              cy="50"
              r="45"
              pathLength="100"
              stroke="currentColor"
              stroke-linecap="round"
              :stroke-dasharray="card.percent + ' 100'"
              transform="rotate(-90 50 50)"
            />
          </svg>
          <span v-if="card.stale">—</span>
          <template v-else>
            <b
              :style="{
                fontSize:
                  Math.min(23, 115 / String(Math.abs(card.remaining)).length) +
                  'cqi',
              }"
              >{{ Math.abs(card.remaining).toLocaleString('ru-RU') }}</b
            >
            <span>км</span>
          </template>
        </div>
        <strong>{{
          card.stale
            ? 'Обновите пробег'
            : card.remaining < 0
              ? 'Перепробег'
              : card.remaining === 0
                ? 'Пора менять'
                : 'Осталось'
        }}</strong>
        <small>Замена на <br />{{ km(card.due) }}</small>
      </article>
    </div>
    <button
      v-if="cards.length > 3"
      class="wide"
      @click="expanded = !expanded"
      :aria-expanded="expanded"
    >
      {{ expanded ? 'Свернуть' : 'Все работы · ' + cards.length }}
    </button>
  </template>
</template>

<style scoped>
.cards {
  display: grid;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  gap: 8px;
  margin: 0 -4px;
}
.card {
  background: linear-gradient(130deg, #28282a, #1e1e20);
  border-radius: 16px;
  text-align: center;
  padding: 14px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  --tone: var(--accent);
}
.card.soon {
  --tone: #ffb361;
}
.card.due {
  --tone: #ff7777;
}
.card > svg {
  width: 28px;
  height: 28px;
  margin-bottom: 8px;
}
.title {
  font-size: clamp(13px, 3.5vw, 16px);
  font-weight: 600;
  line-height: 1.2;
  margin-bottom: auto;
  max-width: 100%;
}
.ring {
  text-align: center;
  position: relative;
  display: grid;
  place-content: center;
  width: 92%;
  max-width: 116px;
  aspect-ratio: 1;
  margin: 13px auto 8px;
  container-type: inline-size;
  color: var(--tone);
}
.ring svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  stroke-width: 8;
}
.ring b {
  letter-spacing: -0.04em;
}
.ring span,
.card strong,
.card small {
  font-size: 12px;
}
.card strong {
  color: var(--tone);
  font-weight: 600;
}
.card small {
  margin-top: 7px;
  line-height: 1.4;
}
.card:only-child {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 36%;
  text-align: left;
  padding: 16px;
  column-gap: 10px;
}
.card:only-child .ring {
  grid-column: 2;
  grid-row: 1 / 5;
  margin: auto;
  width: 100%;
}
.card:only-child .title {
  font-size: 17px;
  margin-bottom: 8px;
}
.card:only-child br {
  display: none;
}
.card:only-child small {
  white-space: pre-line;
}
</style>
