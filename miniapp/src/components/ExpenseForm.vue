<script setup lang="ts">
import { settings } from '../preferences'
import { ref, onMounted } from 'vue'
import {
  expensesApi,
  currencies,
  localDate,
  type Category,
  type ExpenseInput,
} from '../expenses'
import { errorText } from '../api'
import type { Vehicle } from '../types'
const props = defineProps<{ cars: Vehicle[]; car: Vehicle }>()
const emit = defineEmits<{ busy: [value: boolean]; saved: [id: number] }>()
const vehicleId = ref(props.car.id)
const categories = ref<Category[]>([])
const categoryId = ref<number>()
const amount = ref('')
const currency = ref<ExpenseInput['currency']>(settings.currency)
const date = ref(localDate())
const mileage = ref<number | ''>('')
const notes = ref('')
const busy = ref(false)
const error = ref('')
async function load() {
  error.value = ''
  try {
    categories.value = (await expensesApi.categories()).categories
    if (!categories.value.length) error.value = 'Нет доступных категорий'
  } catch (e) {
    error.value = errorText(e)
  }
}
onMounted(load)
async function submit() {
  if (busy.value || !categoryId.value) return
  const value = amount.value.trim().replace(',', '.')
  const [whole, decimal = ''] = value.split('.')
  const minor = Number(whole + decimal.padEnd(2, '0'))
  if (
    !/^\d+(\.\d{1,2})?$/.test(value) ||
    !Number.isSafeInteger(minor) ||
    minor <= 0
  ) {
    error.value =
      'Введите сумму больше нуля с точностью до двух знаков после запятой.'
    return
  }
  busy.value = true
  emit('busy', true)
  error.value = ''
  try {
    const { expense } = await expensesApi.create({
      vehicleId: vehicleId.value,
      categoryId: categoryId.value,
      amount: minor,
      currency: currency.value,
      expenseDate: date.value,
      mileage: mileage.value === '' ? null : mileage.value,
      notes: notes.value.trim() || null,
    })
    emit('saved', expense.vehicleId)
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
    emit('busy', false)
  }
}
</script>
<template>
  <form id="expenseForm" @submit.prevent="submit">
    <fieldset :disabled="busy">
      <label
        >Автомобиль<select v-model="vehicleId" name="vehicleId">
          <option v-for="car in cars" :key="car.id" :value="car.id">
            {{ car.brand }} {{ car.model }} · {{ car.year }}
          </option>
        </select></label
      >
      <label
        >Категория<select v-model="categoryId" name="categoryId" required>
          <option disabled :value="undefined">
            {{
              categories.length ? 'Выберите категорию' : 'Загрузка категорий…'
            }}
          </option>
          <option v-for="c in categories" :key="c.id" :value="c.id">
            {{ c.name }}
          </option>
        </select></label
      >
      <div class="pair">
        <label
          >Сумма<input
            name="amount"
            v-model="amount"
            @input="categories.length && (error = '')"
            inputmode="decimal"
            placeholder="0,00"
            required /></label
        ><label
          >Валюта<select name="currency" v-model="currency">
            <option v-for="c in currencies" :key="c">{{ c }}</option>
          </select></label
        >
      </div>
      <div class="pair date-row">
        <label
          >Дата<input
            type="date"
            name="expenseDate"
            v-model="date"
            required /></label
        ><label
          >Пробег, км<input
            name="mileage"
            v-model.number="mileage"
            type="number"
            min="0"
            max="9999999"
            placeholder="—"
        /></label>
      </div>
      <label
        >Комментарий<input
          name="notes"
          v-model="notes"
          maxlength="2000"
          placeholder="Например, полный бак"
      /></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <button
        v-if="error && !categories.length"
        type="button"
        class="wide"
        @click="load"
      >
        Повторить
      </button>
      <button class="wide primary" :disabled="!categoryId || !amount.trim()">
        {{ busy ? 'Сохраняем…' : 'Сохранить расход' }}
      </button>
    </fieldset>
  </form>
</template>
<style scoped>
.pair {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 10px;
}
input,
select {
  min-width: 0;
  height: 46px;
}
label {
  min-width: 0;
}
/* Keep the native iOS picker within its grid column. */
input[type='date'] {
  -webkit-appearance: none;
  appearance: none;
  box-sizing: border-box;
  width: 100%;
  max-width: 100%;
  min-height: 0;
  padding: 0 10px;
  line-height: normal;
}
input[type='date']::-webkit-date-and-time-value {
  text-align: left;
  margin: 0;
}
@media (max-width: 359px) {
  .date-row {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
}
</style>
