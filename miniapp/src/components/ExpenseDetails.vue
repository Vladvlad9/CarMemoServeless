<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { expensesApi, money, type Expense } from '../expenses'
import { errorText } from '../api'
import { km } from '../format'
import type { Vehicle } from '../types'
import Icon from './Icon.vue'
const props = defineProps<{
  expense: Expense
  category: string
  car?: Vehicle
}>()
const emit = defineEmits<{ close: []; removed: [] }>()
const dialog = ref<HTMLDialogElement>()
const confirming = ref(false)
const busy = ref(false)
const error = ref('')
onMounted(() => dialog.value?.showModal())
function close() {
  if (!busy.value) emit('close')
}
function confirmRemoval() {
  error.value = ''
  confirming.value = true
}
async function remove() {
  if (busy.value || !confirming.value) return
  busy.value = true
  error.value = ''
  try {
    await expensesApi.remove(props.expense)
    emit('removed')
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <dialog
    ref="dialog"
    aria-labelledby="expenseTitle"
    @cancel.prevent="close"
    @click.self="close"
  >
    <div class="body">
      <header>
        <h2 id="expenseTitle">
          {{ confirming ? 'Удалить расход?' : 'Детали расхода' }}
        </h2>
        <button aria-label="Закрыть" :disabled="busy" @click="close">
          <Icon name="close" />
        </button>
      </header>
      <p>
        {{ category }} ·
        {{ expense.expenseDate.split('-').reverse().join('.') }}
      </p>
      <strong>{{ money(expense.amount, expense.currency) }}</strong>
      <p v-if="car">
        {{ car.brand }} {{ car.model }} · {{ car.year
        }}<span v-if="expense.mileage != null">
          · {{ km(expense.mileage) }}</span
        >
      </p>
      <p v-if="expense.notes">{{ expense.notes }}</p>
      <template v-if="confirming">
        <p>
          Запись исчезнет из истории расходов и статистики.
          <span v-if="expense.serviceRecordId"
            >Обслуживание останется в истории автомобиля.</span
          >
          <span v-else-if="expense.sparePartId"
            >Запчасть останется в списке с прежним статусом.</span
          >
        </p>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="actions">
          <button :disabled="busy" @click="confirming = false">Отмена</button>
          <button class="danger" :disabled="busy" @click="remove">
            {{ busy ? 'Удаляем…' : 'Удалить' }}
          </button>
        </div>
      </template>
      <template v-else>
        <p>
          Источник ·
          {{
            expense.serviceRecordId
              ? 'Обслуживание'
              : expense.sparePartId
                ? 'Покупка запчасти'
                : 'Вручную'
          }}
        </p>
        <button
          class="wide danger"
          @click="confirmRemoval"
        >
          Удалить расход
        </button>
      </template>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  margin: auto auto 0;
  width: min(100%, 500px);
  border-radius: 26px 26px 0 0;
  padding: 0;
  overscroll-behavior: contain;
}
.body {
  padding: 18px 18px calc(18px + var(--bottom));
  overflow-wrap: anywhere;
}
strong {
  font-size: 28px;
}
p {
  color: #cdced3;
}
.actions {
  display: flex;
  gap: 12px;
}
.actions button {
  flex: 1;
}
.danger {
  color: #ff9797;
  background: #392124;
}
.actions .danger {
  color: white;
  background: #b62d3a;
}
</style>
