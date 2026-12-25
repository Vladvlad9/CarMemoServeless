<script setup lang="ts">
import { settings } from '../preferences'
import { computed, onMounted, ref } from 'vue'
import { call, errorText } from '../api'
import type { Vehicle } from '../types'
import Icon from './Icon.vue'
interface Part {
  serviceRecordId: number | null
  id: number
  name: string
  quantityMilli: number
  unit: string
  price: number | null
  status: 'planned' | 'purchased' | 'installed'
}
interface List {
  id: number
  name: string
  archived: number
  currency: string
  parts: Part[]
}
const props = defineProps<{ car: Vehicle }>()
const emit = defineEmits<{ back: [] }>()
const lists = ref<List[]>([])
const selected = ref<number>()
const archive = ref(false)
const current = computed(() => lists.value.find((l) => l.id === selected.value))
const visible = computed(() =>
  lists.value.filter((l) => Boolean(l.archived) === archive.value),
)
const busy = ref(false)
const error = ref('')
const dialog = ref<HTMLDialogElement>()
const mode = ref<'create' | 'rename' | 'add' | 'edit'>('create')
const titles = {
  create: 'Новый список',
  rename: 'Название и валюта',
  add: 'Добавить запчасть',
  edit: 'Изменить запчасть',
}
const statuses = {
  planned: 'Нужно купить',
  purchased: 'Куплено',
  installed: 'Установлено',
}
const currencies = ['BYN', 'EUR', 'USD']
const draft = ref({
  name: '',
  currency: '',
  quantity: '1',
  unit: 'шт.',
  price: '',
  status: 'planned',
  partId: 0,
})
function open(action: typeof mode.value, part?: Part) {
  mode.value = action
  error.value = ''
  draft.value = {
    name: part?.name ?? (action === 'rename' ? current.value!.name : ''),
    currency: current.value?.currency ?? settings.currency,
    quantity: String((part?.quantityMilli ?? 1000) / 1000),
    unit: part?.unit ?? 'шт.',
    price: part?.price == null ? '' : String(part.price / 100),
    status: part?.status ?? 'planned',
    partId: part?.id ?? 0,
  }
  dialog.value?.showModal()
}
async function request(action = 'lists', data: object = {}) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const vehicleId = props.car.id
    if (action !== 'lists') {
      const result = await call<{ id: number }>('parts', {
        vehicleId,
        listId: selected.value,
        ...data,
        action,
      })
      dialog.value?.close()
      if (action === 'create') selected.value = result.id
      if (action === 'archive' || action === 'restore')
        selected.value = undefined
    }
    lists.value = (
      await call<{ lists: List[] }>('parts', { vehicleId, action: 'lists' })
    ).lists
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}
function save() {
  const d = draft.value
  if (mode.value === 'rename' && d.currency === current.value?.currency)
    return request('rename', { name: d.name })
  if (mode.value === 'create' || mode.value === 'rename')
    return request(mode.value === 'rename' ? 'updateList' : 'create', {
      name: d.name,
      currency: d.currency,
    })
  const q = d.quantity.trim().replace(',', '.')
  const p = d.price.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,3})?$/.test(q) || (p && !/^\d+(\.\d{1,2})?$/.test(p))) {
    error.value = 'Количество — до трёх знаков после запятой, цена — до двух.'
    return
  }
  return request(mode.value, {
    ...d,
    quantityMilli: Math.round(Number(q) * 1000),
    price: p ? Math.round(Number(p) * 100) : null,
  })
}
function remove() {
  if (window.confirm('Удалить запчасть и связанный с ней расход?'))
    request('remove', { partId: draft.value.partId })
}
function money(value: number, list: List) {
  return (
    (value / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2 }) +
    ' ' +
    list.currency
  )
}
function cost(p: Part) {
  return Math.round(((p.price ?? 0) * p.quantityMilli) / 1000)
}
function summary(l: List) {
  const pending = l.parts.filter((p) => p.status === 'planned')
  const remaining = pending.reduce((sum, p) => sum + cost(p), 0)
  const total = l.parts.reduce((sum, p) => sum + cost(p), 0)
  return {
    count: l.parts.length - pending.length,
    remaining,
    total,
    unknown: l.parts.some((p) => p.price === null),
  }
}
const cards = computed(() =>
  visible.value.map((list) => ({ list, ...summary(list) })),
)
const stats = computed(() => current.value && summary(current.value))
onMounted(() => request())
</script>
<template>
  <section class="parts">
    <button @click="current ? (selected = undefined) : emit('back')">
      ‹ {{ current ? 'К спискам' : 'В гараж' }}
    </button>
    <p>{{ car.brand }} {{ car.model }} · {{ car.year }}</p>
    <h1>{{ current?.name ?? 'Списки запчастей' }}</h1>
    <div v-if="error && !dialog?.open" role="alert">
      {{ error }} <button @click="request()">Обновить</button>
    </div>
    <fieldset :disabled="busy">
      <template v-if="current && stats">
        <article>
          <strong
            >Куплено {{ stats.count }} из {{ current.parts.length }}</strong
          >
          <progress :value="stats.count" :max="current.parts.length || 1" />
          <div class="row">
            <span>Всего</span><b>{{ money(stats.total, current) }}</b>
          </div>
          <div class="row">
            <span>Осталось купить</span
            ><b>{{ money(stats.remaining, current) }}</b>
          </div>
          <small v-if="stats.unknown"
            >Суммы без позиций с неизвестной ценой</small
          >
        </article>
        <small v-if="!archive"
          >Покупки с ценой попадут в расходы. При отмене покупки связанный
          расход удалится.</small
        >
        <button v-if="!archive" class="wide primary" @click="open('add')">
          ＋ Добавить запчасть
        </button>
        <p v-if="!current.parts.length">В списке пока нет запчастей.</p>
        <div v-for="part in current.parts" :key="part.id" class="row item">
          <button
            :aria-label="
              part.status === 'planned'
                ? 'Отметить покупку'
                : 'Вернуть в покупки'
            "
            :disabled="archive || part.status === 'installed'"
            @click="
              request('edit', {
                ...part,
                partId: part.id,
                status: part.status === 'planned' ? 'purchased' : 'planned',
              })
            "
          >
            {{ part.status === 'planned' ? '○' : '✓' }}
          </button>
          <button
            class="entry"
            :disabled="archive || !!part.serviceRecordId"
            @click="open('edit', part)"
          >
            <span
              >{{ part.name
              }}<small
                >{{ part.quantityMilli / 1000 }} {{ part.unit }} ·
                {{
                  part.serviceRecordId
                    ? 'Установлено при обслуживании'
                    : statuses[part.status]
                }}</small
              ></span
            ><b>{{ part.price === null ? '—' : money(cost(part), current) }}</b>
          </button>
        </div>
        <button v-if="!archive" class="wide" @click="open('rename')">
          Название и валюта
        </button>
        <button class="wide" @click="request(archive ? 'restore' : 'archive')">
          {{ archive ? 'Восстановить' : 'В архив' }}
        </button>
      </template>
      <template v-else>
        <div class="row">
          <button :class="{ primary: !archive }" @click="archive = false">
            Активные</button
          ><button :class="{ primary: archive }" @click="archive = true">
            Архив
          </button>
        </div>
        <button v-if="!archive" class="wide primary" @click="open('create')">
          ＋ Новый список
        </button>
        <p v-if="!cards.length && !error">
          {{
            busy
              ? 'Загрузка…'
              : archive
                ? 'Архив пуст'
                : 'Создайте первый список, например «ТО на 120 000 км».'
          }}
        </p>
        <button
          v-for="card in cards"
          :key="card.list.id"
          class="entry wide"
          @click="selected = card.list.id"
        >
          <span
            >{{ card.list.name
            }}<small
              >Куплено {{ card.count }} из {{ card.list.parts.length }} ·
              {{ money(card.total, card.list)
              }}{{ card.unknown ? ' + без цены' : '' }}</small
            ></span
          ><Icon name="arrow" />
        </button>
      </template>
    </fieldset>
    <dialog
      ref="dialog"
      @cancel="busy && $event.preventDefault()"
      @close="!busy && (error = '')"
    >
      <form @submit.prevent="save">
        <fieldset :disabled="busy">
          <div class="row">
            <h2>{{ titles[mode] }}</h2>
            <button type="button" aria-label="Закрыть" @click="dialog?.close()">
              ×
            </button>
          </div>
          <label
            >Название<input
              v-model.trim="draft.name"
              required
              maxlength="100"
              autofocus
          /></label>
          <label v-if="mode === 'create' || mode === 'rename'"
            >Валюта списка<select v-model="draft.currency" required>
              <option disabled value="">Выберите валюту</option>
              <option
                v-if="current && !currencies.includes(current.currency)"
                disabled
                :value="current.currency"
              >
                {{ current.currency }} (текущая)
              </option>
              <option v-for="c in currencies" :key="c">
                {{ c }}
              </option>
            </select></label
          >
          <small
            v-if="mode === 'rename' && current?.currency !== draft.currency"
            >Валюта изменится для всех запчастей и связанных расходов. Числа
            останутся прежними, пересчёта по курсу нет.</small
          >
          <template v-if="mode === 'add' || mode === 'edit'">
            <div class="row">
              <label
                >Количество<input
                  v-model="draft.quantity"
                  required
                  inputmode="decimal"
              /></label>
              <label
                >Единица<select v-model="draft.unit">
                  <option
                    v-for="u in ['шт.', 'л', 'кг', 'компл.', 'м']"
                    :key="u"
                  >
                    {{ u }}
                  </option>
                </select></label
              >
            </div>
            <label
              >Цена за единицу, {{ current?.currency
              }}<input
                v-model="draft.price"
                inputmode="decimal"
                placeholder="Необязательно"
            /></label>
            <label
              >Статус<select v-model="draft.status">
                <option
                  v-for="(label, key) in statuses"
                  :key="key"
                  :value="key"
                >
                  {{ label }}
                </option>
              </select></label
            >
          </template>
          <p v-if="error" role="alert">{{ error }}</p>
          <button
            class="wide primary"
            :disabled="!draft.name || (mode === 'create' && !draft.currency)"
          >
            Сохранить
          </button>
          <button
            v-if="mode === 'edit'"
            type="button"
            class="wide"
            @click="remove"
          >
            Удалить запчасть
          </button>
        </fieldset>
      </form>
    </dialog>
  </section>
</template>
<style scoped>
.parts {
  overflow-wrap: anywhere;
}
.row,
.entry {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.row button,
.entry,
label {
  flex: 1;
  min-width: 0;
}
.item button:first-child {
  flex: 0 0 44px;
}
.entry {
  text-align: left;
  padding: 16px;
}
.item {
  margin: 8px 0;
}
small {
  display: block;
  color: var(--muted);
  margin-top: 5px;
  font-weight: 400;
}
article {
  background: var(--surface);
  padding: 18px;
  border-radius: 20px;
  line-height: 1.75;
}
progress {
  display: block;
  width: 100%;
  accent-color: white;
  margin: 10px 0;
  height: 8px;
}
select {
  display: block;
  width: 100%;
  margin-top: 5px;
  font: inherit;
  font-size: 16px;
  background: var(--surface);
  color: white;
  padding: 12px;
  border: 1px solid #38383b;
  border-radius: 13px;
}
[role='alert'] {
  color: #ffaaa2;
}
</style>
