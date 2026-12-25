<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { Vehicle, Photo, Mode } from '../types'
import { api, errorText } from '../api'
import { km } from '../format'
import { photoUrl, compressPhoto } from '../photo'
import Credit from './Credit.vue'

const props = defineProps<{
  mode: Mode
  cars: Vehicle[]
  car?: Vehicle
  photo?: Photo
}>()
const emit = defineEmits<{
  select: [car: Vehicle]
  updated: [car: Vehicle]
  photo: [id: number, photo: Photo]
  close: []
}>()
const dialog = ref<HTMLDialogElement>()
const mode = ref(props.mode)
const titles = {
  choose: 'Мой гараж',
  edit: 'Изменить автомобиль',
  add: 'Добавить автомобиль',
  photo: 'Фото автомобиля',
  update: 'Обновить пробег',
}
const brand = ref(mode.value === 'edit' ? (props.car?.brand ?? '') : '')
const model = ref(mode.value === 'edit' ? (props.car?.model ?? '') : '')
const year = ref<number | undefined>(mode.value === 'edit' ? props.car?.year : undefined)
const mileage = ref(mode.value === 'update' ? props.car?.mileage : undefined)
const draft = ref(mode.value === 'photo' ? props.photo?.data : null)
const credit = ref(mode.value === 'photo' ? props.photo?.credit : null)
const saving = ref(false)
const preparing = ref(false)
const error = ref('')
const created = ref<Vehicle>()
let revision = 0

let original = props.photo
onMounted(async () => {
  dialog.value?.showModal()
  if (mode.value !== 'photo' || original || !props.car) return
  preparing.value = true
  try {
    original = await api.photo(props.car.id)
    draft.value = original.data
    credit.value = original.credit
  } catch (e) {
    error.value = errorText(e)
  } finally {
    preparing.value = false
  }
})
function close() {
  if (saving.value) return
  dialog.value?.close()
  emit('close')
}
function choose(car: Vehicle) {
  emit('select', car)
  close()
}
function clear() {
  revision++
  draft.value = null
  credit.value = null
  preparing.value = false
  error.value = ''
}
async function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  const token = ++revision
  preparing.value = true
  error.value = ''
  try {
    const data = await compressPhoto(file)
    if (token === revision) {
      draft.value = data
      credit.value = null
    }
  } catch (e) {
    if (token === revision) error.value = errorText(e)
  } finally {
    if (token === revision) preparing.value = false
  }
}
async function save() {
  if (saving.value || preparing.value) return
  saving.value = true
  error.value = ''
  try {
    if (mode.value === 'edit' && props.car) {
      const { car } = await api.edit(props.car.id, {
        brand: brand.value,
        model: model.value,
        year: Number(year.value),
      })
      emit('updated', car)
    } else if (mode.value === 'update' && props.car) {
      const { car } = await api.update(props.car.id, Number(mileage.value))
      emit('updated', car)
    } else {
      if (mode.value === 'add') {
        const { car } = await api.add({
          brand: brand.value,
          model: model.value,
          year: Number(year.value),
          mileage: Number(mileage.value),
        })
        created.value = car
        emit('select', car)
        // From here on a retry must never repeat the vehicle insert.
        mode.value = 'photo'
      }
      const id = created.value?.id ?? props.car?.id
      const previous = created.value ? null : original?.data
      const data = draft.value ?? null
      if (
        id &&
        (data !== previous ||
          (!created.value && original?.credit && !credit.value))
      ) {
        await api.savePhoto(id, data)
        emit('photo', id, { data, credit: null })
      }
    }
  } catch (e) {
    error.value =
      (created.value
        ? 'Фото не подтверждено. Повторите сохранение фото. '
        : '') + errorText(e)
    return
  } finally {
    saving.value = false
  }
  close()
}
</script>
<template>
  <dialog ref="dialog" aria-labelledby="heading" @cancel.prevent="close">
    <header>
      <h2 id="heading">{{ created ? 'Автомобиль добавлен' : titles[mode] }}</h2>
      <button id="close" :disabled="saving" aria-label="Закрыть" @click="close">
        ✕
      </button>
    </header>
    <div v-if="mode === 'choose'" id="cars">
      <button
        v-for="item in cars"
        :key="item.id"
        class="wide"
        @click="choose(item)"
      >
        {{ item.brand }} {{ item.model }} · {{ item.year }} ·
        {{ km(item.mileage) }}
      </button>
      <button class="primary wide" @click="mode = 'add'">
        ＋ Добавить автомобиль
      </button>
    </div>
    <form v-else @submit.prevent="save">
      <fieldset v-if="mode === 'add' || mode === 'edit'" :disabled="saving">
        <label
          >Марка<input
            v-model.trim="brand"
            name="brand"
            placeholder="BMW"
            required
            maxlength="60"
            pattern=".*\S.*"
        /></label>
        <label
          >Модель<input
            v-model.trim="model"
            name="model"
            placeholder="320d"
            required
            maxlength="60"
            pattern=".*\S.*"
        /></label>
        <label
          >Год выпуска<input
            v-model.number="year"
            name="year"
            type="number"
            inputmode="numeric"
            min="1886"
            :max="new Date().getUTCFullYear() + 1"
            placeholder="2018"
            required
        /></label>
      </fieldset>
      <label v-if="mode === 'add' || mode === 'update'" id="distance"
        >Текущий пробег, км<input
          v-model.number="mileage"
          :disabled="saving"
          name="mileage"
          type="number"
          inputmode="numeric"
          :min="mode === 'update' ? car?.mileage : 0"
          max="9999999"
          placeholder="184520"
          required
      /></label>
      <div v-if="mode === 'add' || mode === 'photo'" id="photoFields">
        <label class="picker">
          <img
            v-if="draft"
            id="preview"
            :src="photoUrl(draft)"
            alt="Предпросмотр фото"
          />
          <span>{{
            draft ? 'Загрузить своё фото' : '＋ Загрузить своё фото'
          }}</span>
          <input
            id="upload"
            :disabled="saving || preparing"
            type="file"
            accept="image/*"
            aria-label="Выбрать фото автомобиля"
            @change="pick"
          />
        </label>
        <Credit id="draftCredit" :credit="credit" />
        <button
          v-if="draft"
          type="button"
          id="clearPhoto"
          :disabled="saving"
          @click="clear"
        >
          Убрать фото
        </button>
      </div>
      <p role="alert">{{ preparing ? 'Подготавливаем фото…' : error }}</p>
      <button
        class="primary wide"
        type="submit"
        :disabled="
          saving ||
          preparing ||
          (mode === 'photo' && !original && !created && !draft)
        "
      >
        {{ saving ? 'Сохраняем…' : 'Сохранить' }}
      </button>
    </form>
  </dialog>
</template>
