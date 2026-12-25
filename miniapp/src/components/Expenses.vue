<script setup lang="ts">
import ExpenseDetails from './ExpenseDetails.vue'
import { ref, computed, watch } from 'vue'
import { errorText } from '../api'
import { km } from '../format'
import {
  expensesApi,
  currencies,
  localDate,
  money,
  type Category,
  type Expense,
  type Summary,
  type Filter,
  type Cursor,
} from '../expenses'
import type { Vehicle } from '../types'
defineProps<{ cars: Vehicle[] }>()
defineEmits<{ expense: []; add: [] }>()
const vehicleId = defineModel<number>()
const currency = ref<Filter['currency']>()
const category = ref<number>()
const periods = ['Месяц', 'Год', 'Всё время']
const period = ref('Всё время')
const filter = computed<Filter | undefined>(() => {
  if (!vehicleId.value) return
  const today = localDate()
  const range =
    period.value === 'Месяц'
      ? { from: today.slice(0, 7) + '-01', to: today }
      : period.value === 'Год'
        ? { from: today.slice(0, 4) + '-01-01', to: today }
        : {}
  return {
    vehicleId: vehicleId.value,
    categoryId: category.value,
    currency: currency.value,
    ...range,
  }
})
const categories = ref<Category[]>([])
const selected = ref<Expense>()
function removed() {
  selected.value = undefined
  load()
}
const rows = ref<Expense[]>([])
const summary = ref<Summary>()
const next = ref<Cursor | null>(null)
const busy = ref(false)
const error = ref('')
let revision = 0
async function load(more = false) {
  const token = ++revision
  const query = filter.value
  error.value = ''
  if (!more) {
    summary.value = undefined
    rows.value = []
    next.value = null
  }
  if (!query) {
    busy.value = false
    return
  }
  busy.value = true
  try {
    const [page, stats, options] = await Promise.all([
      expensesApi.list(query, next.value),
      more ? summary.value : expensesApi.summary(query),
      categories.value.length ? null : expensesApi.categories(),
    ])
    if (token !== revision) return
    if (options) categories.value = options.categories
    summary.value = stats
    rows.value.push(...page.expenses)
    next.value = page.next
  } catch (e) {
    if (token === revision) error.value = errorText(e)
  } finally {
    if (token === revision) busy.value = false
  }
}
watch(filter, () => load(), { immediate: true })
function name(id: number) {
  return categories.value.find((c) => c.id === id)?.name ?? 'Категория №' + id
}
const groups = computed(() => {
  const stats = summary.value
  if (!stats) return []
  return stats.totals.map((t) => {
    const months = stats.byMonth.filter((m) => m.currency === t.currency)
    return {
      ...t,
      months,
      peak: Math.max(...months.map((m) => m.total)),
      categories: stats.byCategory
        .filter((c) => c.currency === t.currency)
        .sort((a, b) => b.total - a.total),
    }
  })
})
const monthLabel = new Intl.DateTimeFormat('ru-RU', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
})
</script>
<template>
  <section id="expenses">
    <h1>Расходы</h1>
    <template v-if="vehicleId">
      <select v-model="vehicleId" aria-label="Автомобиль">
        <option v-for="car in cars" :key="car.id" :value="car.id">
          {{ car.brand }} {{ car.model }} · {{ car.year }}
        </option>
      </select>
      <div class="period">
        <button
          v-for="p in periods"
          :key="p"
          :aria-pressed="period === p"
          @click="period = p"
        >
          {{ p }}
        </button>
      </div>
      <div class="filters">
        <select v-model="category" aria-label="Категория">
          <option :value="undefined">Все категории</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">
            {{ c.name }}
          </option>
        </select>
        <select v-model="currency" aria-label="Валюта">
          <option :value="undefined">Все валюты</option>
          <option v-for="c in currencies" :key="c">{{ c }}</option>
        </select>
      </div>
      <button class="wide primary" @click="$emit('expense')">
        ＋ Добавить расход
      </button>
      <article v-for="g in groups" :key="g.currency">
        <small
          >Всего потрачено · {{ g.count }}
          {{
            g.count % 10 === 1 && g.count % 100 !== 11
              ? 'запись'
              : [2, 3, 4].includes(g.count % 10) &&
                  ![12, 13, 14].includes(g.count % 100)
                ? 'записи'
                : 'записей'
          }}</small
        >
        <strong>{{ money(g.total, g.currency) }}</strong>
        <div v-for="c in g.categories" :key="c.categoryId" class="breakdown">
          <div class="line">
            <span>{{ name(c.categoryId) }}</span><b>{{
              money(c.total, c.currency)
            }}</b>
          </div>
          <div class="track">
            <div :style="{ width: (c.total / g.total) * 100 + '%' }"></div>
          </div>
        </div>
        <details v-if="g.months.length > 1">
          <summary>По месяцам</summary>
          <div v-for="m in g.months" :key="m.month" class="month">
            <span>{{ monthLabel.format(new Date(m.month + '-01')) }}</span>
            <div class="track">
              <div :style="{ width: (m.total / g.peak) * 100 + '%' }"></div>
            </div>
            {{ money(m.total, m.currency) }}
          </div>
        </details>
      </article>
      <h2 v-if="rows.length">История расходов</h2>
      <button v-for="r in rows" :key="r.id" class="entry" @click="selected = r">
        <span class="line">
          <b>{{ name(r.categoryId) }}</b><b>{{
            money(r.amount, r.currency)
          }}</b>
        </span>
        <small
          >{{ r.expenseDate.split('-').reverse().join('.')
          }}{{ r.mileage !== null ? ' · ' + km(r.mileage) : '' }}</small
        >
        <span v-if="r.notes">{{ r.notes }}</span>
      </button>
      <p v-if="busy" role="status">Загружаем расходы…</p>
      <div v-else-if="error" role="alert">
        {{ error }}<button class="wide" @click="load(!!next)">Повторить</button>
      </div>
      <p v-else-if="!rows.length">
        {{
          category || currency || period !== 'Всё время'
            ? 'Нет расходов по выбранным фильтрам.'
            : 'Добавьте первый расход, чтобы увидеть статистику.'
        }}
      </p>
      <button v-else-if="next" class="wide" @click="load(true)">
        Показать ещё
      </button>
    </template>
    <template v-else
      ><p>Чтобы вести расходы, добавьте автомобиль.</p>
      <button class="wide primary" @click="$emit('add')">
        ＋ Добавить автомобиль
      </button></template
    >
    <ExpenseDetails
      v-if="selected"
      :expense="selected"
      :category="name(selected.categoryId)"
      :car="cars.find((c) => c.id === selected?.vehicleId)"
      @close="selected = undefined"
      @removed="removed"
    />
  </section>
</template>
<style scoped>
.period,
.filters,
.line,
.month {
  display: flex;
  align-items: center;
  gap: 8px;
}
.period {
  background: var(--surface);
  padding: 4px;
  border-radius: 15px;
  margin-top: 12px;
}
.period button {
  flex: 1;
  font-size: 14px;
  padding: 6px;
  min-height: 38px;
  color: var(--muted);
}
.period button[aria-pressed='true'] {
  background: var(--accent);
  color: #101011;
}
.filters {
  margin: 6px 0;
}
#expenses .filters select:last-child {
  width: 42%;
  flex: none;
}
article {
  background: linear-gradient(130deg, #2c2d31, #1d1d20);
  border: 1px solid #38383b;
  padding: 18px;
  border-radius: 21px;
  margin-top: 14px;
}
small,
p,
.month {
  color: var(--muted);
}
strong {
  display: block;
  font-size: 30px;
  letter-spacing: -0.8px;
  margin: 4px 0 18px;
  font-variant-numeric: tabular-nums;
}
.line {
  justify-content: space-between;
}
.line b:last-child {
  flex-shrink: 0;
  max-width: 57%;
  text-align: right;
}
.breakdown,
.month {
  font-size: 14px;
  margin-top: 14px;
}
.track {
  height: 5px;
  border-radius: 5px;
  background: #46464b;
  margin-top: 7px;
  overflow: hidden;
}
.track div {
  height: 100%;
  border-radius: 5px;
  background: var(--accent);
}
.month .track {
  flex: 1;
  margin: 0;
}
.month span {
  width: 65px;
}
details {
  margin-top: 18px;
  font-size: 14px;
}
summary {
  cursor: pointer;
}
h2 {
  font-size: 19px;
  margin: 14px 0 0;
}
.entry {
  display: block;
  width: 100%;
  background: transparent;
  font-weight: 400;
  text-align: left;
  border-radius: 0;
  overflow-wrap: anywhere;
  padding: 14px 0;
  border-bottom: 1px solid #303034;
}
.entry small {
  display: block;
  margin: 4px 0;
}
</style>
