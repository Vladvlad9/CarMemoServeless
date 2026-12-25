<script setup lang="ts">
import { settings } from '../preferences'
import { ref, onMounted, watch } from 'vue'
import { currencies, money } from '../expenses'
import { api, errorText } from '../api'
import type { PurchasedPart, ServiceCategory, Vehicle } from '../types'
const props = defineProps<{ car: Vehicle; cars: Vehicle[] }>()
const emit = defineEmits<{ saved: [id: number]; busy: [value: boolean] }>()
const vehicleId = ref(props.car.id)
const mileage = ref(props.car.mileage)
const categoryId = ref<number>()
const categories = ref<ServiceCategory[]>([])
const title = ref('')
const now = new Date()
const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 10)
const serviceDate = ref(today)
const parts = ref('')
const labor = ref('')
const currency = ref(settings.currency)
const intervalKm = ref<number | ''>('')
const intervalMonths = ref<number | ''>('')
const notes = ref('')
const loadError = ref('')
const error = ref('')
const saving = ref(false)
const purchases = ref<PurchasedPart[]>([])
const selectedParts = ref<number[]>([])
const partsError = ref('')
const loadingParts = ref(false)
let revision = 0
async function loadPurchases() {
  const token = ++revision
  purchases.value = []
  selectedParts.value = []
  partsError.value = ''
  loadingParts.value = true
  try {
    const result = await api.purchasedParts(vehicleId.value)
    if (token === revision) purchases.value = result.parts
  } catch (e) {
    if (token === revision) partsError.value = errorText(e)
  } finally {
    if (token === revision) loadingParts.value = false
  }
}
watch(vehicleId, loadPurchases, { immediate: true })
watch(vehicleId, (id) => {
  const vehicle = props.cars.find((item) => item.id === id)
  if (vehicle) mileage.value = vehicle.mileage
})
async function load() {
  loadError.value = ''
  try {
    categories.value = (await api.serviceCategories()).categories
    if (!categories.value.length) loadError.value = 'Категории пока недоступны.'
  } catch (e) {
    loadError.value = errorText(e)
  }
}
onMounted(load)

// All offered currencies use two decimal places. Avoid rounding via floats.
function minorUnits(value: string) {
  if (!value.trim()) return null
  const [whole, fraction = ''] = value.trim().replace(',', '.').split('.')
  return Number(whole + fraction.padEnd(2, '0'))
}
async function submit() {
  if (saving.value || !categoryId.value) return
  saving.value = true
  emit('busy', true)
  error.value = ''
  try {
    const partsCost = minorUnits(parts.value)
    const laborCost = minorUnits(labor.value)
    const { record } = await api.createServiceRecord({
      vehicleId: vehicleId.value,
      categoryId: categoryId.value,
      purchasedPartIds: selectedParts.value,
      title: title.value.trim(),
      serviceDate: serviceDate.value,
      mileage: mileage.value,
      partsCost,
      laborCost,
      currency:
        partsCost === null && laborCost === null ? null : currency.value,
      notes: notes.value.trim() || null,
      intervalKm: intervalKm.value || null,
      intervalMonths: intervalMonths.value || null,
    })
    emit('saved', record.vehicleId)
  } catch (e) {
    error.value = errorText(e)
  } finally {
    saving.value = false
    emit('busy', false)
  }
}
</script>
<template>
  <form id="serviceForm" @submit.prevent="submit">
    <fieldset :disabled="saving">
      <label
        >Автомобиль<select name="vehicleId" v-model="vehicleId" required>
          <option v-for="item in cars" :key="item.id" :value="item.id">
            {{ item.brand }} {{ item.model }} · {{ item.year }}
          </option>
        </select></label
      >
      <label
        >Категория<select
          name="categoryId"
          v-model="categoryId"
          required
          :disabled="!categories.length"
        >
          <option disabled :value="undefined">
            {{
              categories.length || loadError
                ? 'Выберите категорию'
                : 'Загружаем категории…'
            }}
          </option>
          <option v-for="c in categories" :key="c.id" :value="c.id">
            {{ c.name }}
          </option>
        </select></label
      >
      <div v-if="loadError" role="alert">
        {{ loadError }} <button type="button" @click="load">Повторить</button>
      </div>
      <label
        >Название работы<input
          name="title"
          v-model="title"
          required
          maxlength="160"
          pattern=".*\S.*"
          placeholder="Замена моторного масла"
      /></label>
      <div class="pair">
        <label
          >Дата<input
            name="serviceDate"
            type="date"
            v-model="serviceDate"
            required
            :max="today"
        /></label>
        <label
          >Пробег, км<input
            name="mileage"
            type="number"
            inputmode="numeric"
            min="0"
            max="9999999"
            v-model.number="mileage"
            required
        /></label>
      </div>
      <small
        >Пробег на дату работы. Текущий пробег в гараже не изменится.</small
      >
      <details class="purchases">
        <summary>
          Купленные запчасти{{
            selectedParts.length ? ' · ' + selectedParts.length : ''
          }}
        </summary>
        <small v-if="loadingParts">Загружаем покупки…</small>
        <small v-else-if="partsError" role="alert">{{ partsError }}</small>
        <small v-else-if="!purchases.length"
          >В активных списках этой машины нет запчастей со статусом
          «Куплено».</small
        >
        <template v-else>
          <small
            >Выбранные позиции целиком перейдут в «Установлено». Их стоимость
            повторно не добавится.</small
          >
          <template v-for="(part, i) in purchases" :key="part.id">
            <h3 v-if="purchases[i - 1]?.listId !== part.listId">
              {{ part.listName }}
            </h3>
            <label class="purchase"
              ><input
                type="checkbox"
                v-model="selectedParts"
                :value="part.id"
              />
              <span
                >{{ part.name
                }}<small
                  >{{ part.quantityMilli / 1000 }} {{ part.unit }} ·
                  {{
                    part.price === null
                      ? 'Без цены'
                      : money(
                          Math.round((part.price * part.quantityMilli) / 1000),
                          part.currency,
                        )
                  }}</small
                ></span
              ></label
            >
          </template>
        </template>
        <button
          type="button"
          v-if="!loadingParts && (partsError || error || !purchases.length)"
          @click="loadPurchases"
        >
          Обновить список
        </button>
      </details>
      <details>
        <summary>Стоимость</summary>
        <small
          >Укажите работу и только те детали, которые ещё не учтены в
          покупках.</small
        >
        <label
          >Валюта<select name="currency" v-model="currency">
            <option v-for="code in currencies" :key="code">
              {{ code }}
            </option>
          </select></label
        >
        <div class="pair">
          <label
            >Другие детали<input
              name="partsCost"
              inputmode="decimal"
              v-model.trim="parts"
              pattern="[0-9]{1,12}([.,][0-9]{1,2})?"
              placeholder="0,00"
          /></label>
          <label
            >Работа<input
              name="laborCost"
              inputmode="decimal"
              v-model.trim="labor"
              pattern="[0-9]{1,12}([.,][0-9]{1,2})?"
              placeholder="0,00"
          /></label>
        </div>
      </details>
      <details>
        <summary>Следующая замена</summary>
        <div class="pair">
          <label
            >Через, км<input
              name="intervalKm"
              type="number"
              inputmode="numeric"
              min="1"
              v-model.number="intervalKm"
              placeholder="10 000"
          /></label>
          <label
            >Через, мес.<input
              name="intervalMonths"
              type="number"
              inputmode="numeric"
              min="1"
              v-model.number="intervalMonths"
              placeholder="12"
          /></label>
        </div>
      </details>
      <label
        >Комментарий<textarea
          name="notes"
          rows="2"
          maxlength="2000"
          v-model="notes"
          placeholder="Детали, артикул, автосервис"
        />
      </label>
    </fieldset>
    <p v-if="error" role="alert">{{ error }}</p>
    <button
      type="submit"
      class="primary wide"
      :disabled="saving || !categories.length"
    >
      {{ saving ? 'Сохраняем…' : 'Сохранить' }}
    </button>
  </form>
</template>
<style scoped>
select,
textarea {
  width: 100%;
  margin-top: 5px;
  border: 1px solid #38383b;
  background: var(--surface);
  color: white;
  display: block;
  padding: 12px;
  border-radius: 13px;
  font: inherit;
  font-size: 16px;
  resize: vertical;
}
input,
select {
  min-width: 0;
  height: 46px;
}
input[type='date'] {
  appearance: none;
  padding: 7px;
}
label {
  min-width: 0;
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
details {
  border-bottom: 1px solid #343438;
}
details[open] {
  padding-bottom: 14px;
}
details label {
  margin-top: 0;
}
summary {
  font-weight: 600;
}
small {
  margin-bottom: 6px;
}
.purchase {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 54px;
  color: white;
  font-size: 16px;
  overflow-wrap: anywhere;
}
.purchase input {
  width: 21px;
  height: 21px;
  flex: none;
  margin: 0;
  padding: 0;
  accent-color: var(--accent);
}
.purchase small {
  display: block;
  margin: 2px 0;
  color: var(--muted);
}
.purchases h3 {
  margin: 12px 0 2px;
  font-size: 14px;
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
