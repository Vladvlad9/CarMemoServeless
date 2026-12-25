<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Vehicle } from '../types'
import Icon from './Icon.vue'
import ExpenseForm from './ExpenseForm.vue'
import ServiceForm from './ServiceForm.vue'

defineProps<{
  page: 'menu' | 'service' | 'expense'
  cars: Vehicle[]
  car?: Vehicle
}>()
const emit = defineEmits<{
  expense: []
  parts: []
  close: []
  vehicle: [mode: 'add' | 'update']
  service: []
  saved: [id: number]
}>()
const dialog = ref<HTMLDialogElement>()
const busy = ref(false)
const actions = [
  ['add', 'car', 'Автомобиль'],
  ['service', 'wrench', 'Обслуживание'],
  ['expense', 'coins', 'Расход'],
  ['parts', 'cart', 'Списки запчастей'],
  ['update', 'gauge', 'Пробег'],
] as const
function choose(action: (typeof actions)[number][0]) {
  if (action === 'expense') emit('expense')
  else if (action === 'service') emit('service')
  else if (action === 'parts') emit('parts')
  else emit('vehicle', action)
}
function close() {
  if (!busy.value) emit('close')
}
onMounted(() => dialog.value?.showModal())
</script>
<template>
  <dialog
    ref="dialog"
    class="sheet"
    aria-labelledby="sheetTitle"
    @cancel.prevent="close"
    @click.self="page === 'menu' && close()"
  >
    <div class="content">
      <header>
        <h2 id="sheetTitle">
          {{
            page === 'menu'
              ? 'Добавить'
              : page === 'expense'
                ? 'Добавить расход'
                : 'Добавить обслуживание'
          }}
        </h2>
        <button aria-label="Закрыть" :disabled="busy" @click="close">
          <Icon name="close" />
        </button>
      </header>
      <template v-if="page === 'menu'">
        <div class="options">
          <button
            v-for="[action, icon, label] in actions"
            :key="action"
            :data-action="action"
            :disabled="action !== 'add' && !car"
            @click="choose(action)"
          >
            <Icon :name="icon" />{{ label }}<Icon name="arrow" />
          </button>
        </div>
        <small v-if="!car"
          >Сначала добавьте автомобиль, чтобы записывать обслуживание и
          пробег.</small
        >
      </template>
      <ExpenseForm
        v-else-if="page === 'expense' && car"
        :cars="cars"
        :car="car"
        @busy="busy = $event"
        @saved="emit('saved', $event)"
      />
      <ServiceForm
        v-else-if="car"
        :cars="cars"
        :car="car"
        @busy="busy = $event"
        @saved="emit('saved', $event)"
      />
    </div>
  </dialog>
</template>
<style scoped>
.sheet {
  margin: auto auto 0;
  padding: 0;
  width: min(100%, 500px);
  border-radius: 26px 26px 0 0;
  max-height: 94dvh;
  overscroll-behavior: contain;
}
.content {
  padding: 10px 18px calc(18px + var(--bottom));
}
.content::before {
  content: '';
  display: block;
  margin: 0 auto 10px;
  width: 38px;
  height: 4px;
  background: #515156;
  border-radius: 4px;
}
header {
  margin-bottom: 14px;
}
header button {
  padding: 8px;
  min-height: 36px;
  border-radius: 50%;
}
header svg {
  width: 20px;
  height: 20px;
}
.options {
  border-radius: 18px;
  overflow: hidden;
}
.options button {
  width: 100%;
  border-radius: 0;
  gap: 14px;
  min-height: 62px;
  padding: 14px 16px;
}
.options button + button {
  border-top: 1px solid #363638;
}
.options svg:last-child {
  margin-left: auto;
  color: var(--muted);
  width: 18px;
}
@media (prefers-reduced-motion: no-preference) {
  .sheet[open] {
    animation: slide-in 0.24s cubic-bezier(0.2, 0.8, 0.25, 1);
  }
  @keyframes slide-in {
    from {
      transform: translateY(100%);
    }
    to {
      transform: translateY(0);
    }
  }
}
</style>
