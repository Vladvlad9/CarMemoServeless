<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { call, errorText } from '../api'
import { settings, colors, save, exportData } from '../preferences'
import { money, currencies } from '../expenses'
import type { Inventory } from '../types'
import Icon from './Icon.vue'
const props = defineProps<Inventory>()
defineEmits<{ archive: [] }>()
const titles = {
  appearance: 'Оформление и валюта',
  notifications: 'Напоминания',
  trash: 'Корзина расходов',
  export: 'Экспорт данных',
  about: 'О CarMemo',
  privacy: 'Конфиденциальность',
  help: 'Помощь',
}
type Page = keyof typeof titles
const page = ref<Page>('appearance')
const dialog = ref<HTMLDialogElement>()
const draft = ref({ ...settings })
const error = ref('')
const busy = ref(false)
const status = ref('')
const url = ref('')
const data = ref('')
const before = ref<number | null>(null)
interface Deleted {
  id: number
  category: string
  brand: string
  model: string
  archived: number
  amount: number
  currency: string
  date: string
  notes: string | null
}
const items = ref<Deleted[]>([])
function clearExport() {
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = ''
  data.value = ''
}
onUnmounted(clearExport)
function open(target: Page) {
  page.value = target
  error.value = ''
  status.value = ''
  draft.value = { ...settings }
  dialog.value?.showModal()
  if (target === 'trash') {
    items.value = []
    before.value = null
    run(loadTrash)
  }
}
function close() {
  if (busy.value) return
  dialog.value?.close()
  clearExport()
}
async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    await action()
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}
function submit() {
  run(async () => {
    if (!draft.value.enabled) draft.value.telegram = false
    await save(draft.value)
    dialog.value?.close()
  })
}
async function loadTrash() {
  const response = await call<{ items: Deleted[]; next: number | null }>(
    'expenseTrash',
    { action: 'list', before: before.value },
  )
  items.value.push(...response.items)
  before.value = response.next
}
function restore(id: number) {
  run(async () => {
    await call('expenseTrash', { action: 'restore', id })
    items.value = items.value.filter((i) => i.id !== id)
    status.value = 'Расход восстановлен и снова учитывается в статистике.'
  })
}
async function prepare() {
  data.value = await exportData(props.cars)
  url.value = URL.createObjectURL(
    new Blob([data.value], { type: 'application/json' }),
  )
}
async function copy() {
  await navigator.clipboard.writeText(data.value)
  status.value = 'Данные скопированы'
}
</script>
<template>
  <div id="preferences">
    <h2>Настройки</h2>
    <div class="block">
      <button @click="open('appearance')">
        <Icon name="settings" />Оформление
        <span
          ><i :style="{ background: colors[settings.accent][1] }" />{{
            colors[settings.accent][0]
          }}</span
        ><Icon name="arrow" />
      </button>
      <button @click="open('appearance')">
        <Icon name="coins" />Основная валюта<span>{{ settings.currency }}</span
        ><Icon name="arrow" />
      </button>
    </div>
    <h2>Уведомления</h2>
    <div class="block">
      <button @click="open('notifications')">
        <Icon name="bell" />Пробег и ТО<span>{{
          settings.enabled ? 'Вкл.' : 'Выкл.'
        }}</span
        ><Icon name="arrow" />
      </button>
      <button @click="open('notifications')">
        <Icon name="send" />В Telegram<span>{{
          settings.telegram ? 'Вкл.' : 'Выкл.'
        }}</span
        ><Icon name="arrow" />
      </button>
    </div>
    <h2>Данные</h2>
    <div class="block">
      <button @click="open('trash')">
        <Icon name="trash" />Корзина расходов<span /><Icon name="arrow" />
      </button>
      <button @click="open('export')">
        <Icon name="download" />Экспорт данных<span /><Icon name="arrow" />
      </button>
      <button v-if="archived.length" @click="$emit('archive')">
        <Icon name="car" />Архив автомобилей<span>{{ archived.length }}</span
        ><Icon name="arrow" />
      </button>
    </div>
    <h2>Приложение</h2>
    <div class="block">
      <button
        v-for="key in ['about', 'help', 'privacy'] as const"
        :key="key"
        @click="open(key)"
      >
        <Icon
          :name="key === 'privacy' ? 'lock' : key === 'help' ? 'help' : 'info'"
        />{{ titles[key] }}<span /><Icon name="arrow" />
      </button>
    </div>
    <dialog
      ref="dialog"
      aria-labelledby="prefTitle"
      @cancel.prevent="close"
      @click.self="close"
    >
      <div class="body">
        <header>
          <h3 id="prefTitle">{{ titles[page] }}</h3>
          <button aria-label="Закрыть" :disabled="busy" @click="close">
            <Icon name="close" />
          </button>
        </header>
        <fieldset :disabled="busy">
          <template v-if="page === 'appearance'">
            <p>Акцентный цвет</p>
            <div class="swatches">
              <button
                v-for="([name, color], key) in colors"
                :key="key"
                :aria-pressed="draft.accent === key"
                @click="draft.accent = key"
              >
                <i :style="{ background: color }" />{{ name }}
              </button>
            </div>
            <label
              >Основная валюта<select v-model="draft.currency">
                <option v-for="c in currencies" :key="c">{{ c }}</option>
              </select></label
            >
            <p>
              Применяется к новым расходам, обслуживанию и спискам запчастей.
              Старые суммы останутся без изменений.
            </p>
          </template>
          <template v-else-if="page === 'notifications'">
            <label class="toggle"
              >Напоминания в гараже<input
                type="checkbox"
                v-model="draft.enabled"
                @change="!draft.enabled && (draft.telegram = false)"
            /></label>
            <template v-if="draft.enabled">
              <label
                >Обновление пробега<select v-model="draft.days">
                  <option v-for="d in [3, 7, 14, 30]" :key="d" :value="d">
                    Раз в {{ d }} {{ d === 3 ? 'дня' : 'дней' }}
                  </option>
                </select></label
              >
              <label
                >Напомнить о ТО<select v-model="draft.km">
                  <option
                    v-for="k in [250, 500, 1000, 2000]"
                    :key="k"
                    :value="k"
                  >
                    За {{ k }} км
                  </option>
                </select></label
              >
              <p>Для обслуживания по дате напомним за 7 дней.</p>
              <label class="toggle"
                >Сообщения в Telegram<input
                  type="checkbox"
                  v-model="draft.telegram"
              /></label>
              <p v-if="draft.telegram">
                Проверка ежедневно в 09:00 UTC. Бот отправит сводку по активным
                авто при наличии напоминаний, не чаще раза в
                {{ draft.days }} дн.
              </p>
            </template>
          </template>
          <template v-else-if="page === 'trash'">
            <p v-if="!items.length && !busy && !error && !before">
              Корзина пуста
            </p>
            <div v-for="item in items" :key="item.id" class="deleted">
              <b
                >{{ item.category }} ·
                {{ money(item.amount, item.currency) }}</b
              >
              <p>
                {{ item.brand }} {{ item.model }} ·
                {{ item.date.split('-').reverse().join('.') }}
              </p>
              <p v-if="item.notes">{{ item.notes }}</p>
              <p v-if="item.archived">
                Сначала восстановите автомобиль из архива.
              </p>
              <button v-else @click="restore(item.id)">Восстановить</button>
            </div>
            <button
              v-if="before || (!items.length && error)"
              class="wide"
              @click="run(loadTrash)"
            >
              Загрузить ещё
            </button>
          </template>
          <template v-else-if="page === 'export'">
            <p>
              JSON для активных машин — пробег, обслуживание, списки запчастей и
              расходы без корзины и фотографий. Суммы в копейках или центах,
              количество деталей в тысячных долях.
            </p>
            <p v-if="!cars.length">Нет активных автомобилей.</p>
            <button v-else-if="!url" class="wide primary" @click="run(prepare)">
              Подготовить файл
            </button>
            <template v-else
              ><a :href="url" download="CarMemo.json">Скачать CarMemo.json</a
              ><button class="wide" @click="run(copy)">
                Скопировать данные
              </button></template
            >
          </template>
          <template v-else-if="page === 'about'"
            ><p>
              CarMemo — бортовой журнал в Telegram. Ведите историю пробега,
              планируйте покупки и отслеживайте расходы по каждой машине.
            </p>
            <p>Язык интерфейса — русский. Пробег — в километрах.</p></template
          >
          <template v-else-if="page === 'help'"
            ><b>Как добавить запись?</b>
            <p>Нажмите «+» на нижней панели и выберите нужное действие.</p>
            <b>Как избежать двойного расхода?</b>
            <p>
              В форме обслуживания выберите купленные запчасти. В «Другие
              детали» внесите только новые покупки.
            </p>
            <b>Как вернуть расход?</b>
            <p>
              В профиле откройте «Корзина расходов» и нажмите «Восстановить».
            </p></template
          >
          <template v-else
            ><p>
              CarMemo использует Telegram ID для доступа к гаражу. Имя, фамилия,
              имя пользователя и язык сохраняются при регистрации. Аватар
              загружается из Telegram.
            </p>
            <p>
              Сведения об автомобилях, их фото, записи и настройки хранятся в
              базе Telegram Serverless. Администратор видит список
              зарегистрированных пользователей.
            </p>
            <p>
              Архив и корзина сохраняют данные. Для сообщений в Telegram
              требуется согласие. Их можно отключить в разделе «Уведомления».
            </p></template
          >
          <p v-if="error" role="alert">{{ error }}</p>
          <p v-if="status" role="status">{{ status }}</p>
          <button
            v-if="page === 'appearance' || page === 'notifications'"
            class="wide primary"
            @click="submit"
          >
            {{ busy ? 'Сохраняем…' : 'Сохранить' }}
          </button>
          <p v-else-if="busy">Загрузка…</p>
        </fieldset>
      </div>
    </dialog>
  </div>
</template>
<style scoped>
h2,
h3 {
  font-size: 20px;
  margin: 0 0 12px;
}
h3 {
  margin: 0;
}
.block {
  overflow: hidden;
  border-radius: 18px;
  margin-bottom: 22px;
}
.block button {
  width: 100%;
  border-radius: 0;
  gap: 12px;
  justify-content: start;
  padding: 15px;
  text-align: left;
  font-size: 15px;
}
.block button + button,
.deleted {
  border-top: 1px solid #39393b;
}
.block span {
  margin-left: auto;
  font-size: 13px;
  font-weight: 400;
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
}
.block svg:last-child {
  width: 16px;
  color: var(--muted);
}
.block svg:first-child {
  width: 21px;
  color: var(--accent);
}
dialog {
  margin: auto auto 0;
  width: min(100%, 500px);
  border-radius: 24px 24px 0 0;
  padding: 0;
  overscroll-behavior: contain;
}
.body {
  padding: 18px 18px calc(18px + var(--bottom));
  overflow-wrap: anywhere;
}
header {
  margin-bottom: 14px;
}
p {
  font-size: 14px;
  line-height: 1.55;
  color: #cacacf;
}
[role='alert'] {
  color: #ff9797;
}
select {
  display: block;
  width: 100%;
  padding: 12px;
  font-size: 16px;
  color: white;
  background: var(--surface);
  border: 1px solid #39393b;
  border-radius: 12px;
  margin-top: 6px;
}
i {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 50%;
}
.swatches {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.swatches button {
  font-size: 14px;
  padding: 8px;
}
.swatches button[aria-pressed='true'] {
  box-shadow: inset 0 0 0 2px var(--accent);
}
.toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 16px;
  color: white;
}
.toggle input {
  width: 22px;
  height: 22px;
  accent-color: var(--accent);
}
.deleted {
  padding: 12px 0;
}
a {
  display: block;
  text-align: center;
  padding: 12px;
  color: var(--accent);
}
</style>
