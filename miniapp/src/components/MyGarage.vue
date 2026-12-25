<script setup lang="ts">
import { ref, computed } from 'vue'
import { api, errorText } from '../api'
import { km } from '../format'
import type { Vehicle, Inventory, GarageAction } from '../types'
import Icon from './Icon.vue'
const props = defineProps<Inventory>()
const emit = defineEmits<{
  add: []
  select: [car: Vehicle]
  manage: [car: Vehicle, mode: 'edit' | 'photo' | 'update']
  inventory: [data: Inventory, primary: boolean]
}>()
defineExpose({
  showArchive() {
    archive.value = true
    document.getElementById('myGarage')?.scrollIntoView()
  },
})
const archive = ref(false)
const target = ref<Vehicle>()
const confirming = ref(false)
const dialog = ref<HTMLDialogElement>()
const busy = ref(false)
const error = ref('')
const items = computed(() => (archive.value ? props.archived : props.cars))
function open(car: Vehicle) {
  target.value = car
  error.value = ''
  confirming.value = false
  dialog.value?.showModal()
}
function close() {
  if (busy.value) return
  dialog.value?.close()
  target.value = undefined
}
function edit(mode: 'edit' | 'photo' | 'update') {
  if (!target.value) return
  emit('manage', target.value, mode)
  close()
}
async function change(action: GarageAction) {
  if (busy.value || !target.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await api.manage(action, target.value.id)
    emit('inventory', result, action === 'primary')
    archive.value = action === 'archive' && !result.cars.length
    busy.value = false
    close()
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section id="myGarage">
    <header>
      <h2>Мой гараж</h2>
      <button v-if="archived.length" class="switch" @click="archive = !archive">
        {{ archive ? 'К машинам' : 'Архив · ' + archived.length }}
      </button>
    </header>
    <p v-if="archive">В архиве · {{ archived.length }}</p>
    <div class="panel">
      <button v-for="car in items" :key="car.id" class="row" @click="open(car)">
        <Icon name="car" /><span
          >{{ car.brand }} {{ car.model
          }}<small>{{ car.year }} · {{ km(car.mileage) }}</small></span
        >
        <b v-if="car.id === cars[0]?.id">Основной</b><Icon name="arrow" />
      </button>
      <p v-if="!items.length">Добавьте первый автомобиль</p>
      <button class="row" @click="emit('add')">
        <Icon name="plus" />Добавить автомобиль
      </button>
    </div>
    <dialog
      ref="dialog"
      aria-labelledby="manageTitle"
      @cancel.prevent="close"
      @click.self="close"
    >
      <div v-if="target" class="body">
        <header>
          <h2 id="manageTitle">
            {{
              confirming
                ? 'Перенести в архив?'
                : target.brand + ' ' + target.model
            }}
          </h2>
          <button aria-label="Закрыть" :disabled="busy" @click="close">
            <Icon name="close" />
          </button>
        </header>
        <p>
          {{ target.brand }} {{ target.model }} · {{ target.year }} ·
          {{ km(target.mileage) }}
        </p>
        <fieldset :disabled="busy">
          <template v-if="confirming">
            <p>
              Автомобиль исчезнет из активного гаража. Фото, пробег,
              обслуживание и расходы сохранятся. Автомобиль можно восстановить в
              профиле.
            </p>
            <p v-if="target.id === cars[0]?.id && cars.length > 1">
              Основным станет {{ cars[1].brand }} {{ cars[1].model }}.
            </p>
            <button class="wide primary" @click="change('archive')">
              Подтвердить перенос
            </button>
            <button class="wide" @click="confirming = false">Отмена</button>
          </template>
          <button
            v-else-if="archive"
            class="wide primary"
            @click="change('restore')"
          >
            Восстановить автомобиль
          </button>
          <template v-else>
            <button class="wide primary" @click="emit('select', target)">
              Открыть в гараже
            </button>
            <button
              v-if="target.id !== cars[0]?.id"
              class="wide"
              @click="change('primary')"
            >
              Сделать основным
            </button>
            <button class="wide" @click="edit('edit')">Изменить данные</button>
            <button class="wide" @click="edit('update')">
              Обновить пробег
            </button>
            <button class="wide" @click="edit('photo')">Изменить фото</button>
            <button class="wide archive" @click="confirming = true">
              Перенести в архив
            </button>
          </template>
        </fieldset>
        <p v-if="error" role="alert">{{ error }}</p>
      </div>
    </dialog>
  </section>
</template>
<style scoped>
#myGarage {
  margin: 22px 0;
}
h2 {
  font-size: 20px;
  margin: 0;
}
.switch {
  background: none;
  color: var(--muted);
  font-size: 14px;
  padding: 0 4px;
}
.panel {
  border-radius: 18px;
  background: var(--surface);
  margin-top: 12px;
  overflow: hidden;
}
.row {
  width: 100%;
  text-align: left;
  justify-content: flex-start;
  gap: 12px;
  border-radius: 0;
  padding: 16px;
}
.row + .row {
  border-top: 1px solid #39393b;
}
.row span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.row svg:last-child {
  width: 16px;
  color: var(--muted);
}
.row b {
  font-size: 11px;
  background: #38383d;
  padding: 5px 8px;
  border-radius: 16px;
}
small,
p {
  color: var(--muted);
  font-weight: 400;
}
.row small {
  display: block;
  margin: 4px 0 0;
}
.panel p {
  padding: 0 16px;
}
dialog {
  margin: auto auto 0;
  width: min(100%, 500px);
  border-radius: 26px 26px 0 0;
  padding: 0;
}
.body {
  padding: 18px 18px calc(18px + var(--bottom));
  overflow-wrap: anywhere;
}
.wide {
  margin: 5px 0;
}
.archive,
[role='alert'] {
  color: #ffaaa7;
}
</style>
