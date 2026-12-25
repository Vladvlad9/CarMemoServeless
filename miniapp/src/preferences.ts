import { reactive } from 'vue'
import { api, call, telegram } from './api'
import {
  expensesApi,
  type ExpenseInput,
  type Cursor as ExpenseCursor,
} from './expenses'
import type { Vehicle, Cursor, ServiceCursor } from './types'
export const colors = {
  platinum: ['Платина', '#f2f4ff'],
  ocean: ['Синий', '#87caff'],
  sunset: ['Оранжевый', '#ffb76b'],
  racing: ['Красный', '#ff8889'],
  violet: ['Фиолетовый', '#c4a4ff'],
  emerald: ['Зелёный', '#79e5b3'],
} as const
export interface Preferences {
  currency: ExpenseInput['currency']
  accent: keyof typeof colors
  days: number
  km: number
  enabled: boolean
  telegram: boolean
}
export const settings = reactive<Preferences>({
  currency: 'BYN',
  accent: 'platinum',
  days: 7,
  km: 500,
  enabled: true,
  telegram: false,
})
export function apply(s: Preferences) {
  Object.assign(settings, {
    currency: s.currency,
    accent: s.accent,
    days: s.days,
    km: s.km,
    enabled: s.enabled,
    telegram: s.telegram,
  })
  document.documentElement.style.setProperty(
    '--accent',
    colors[s.accent]?.[1] ?? colors.platinum[1],
  )
}
export async function save(s: Preferences) {
  if (s.telegram && !settings.telegram) {
    if (!telegram?.requestWriteAccess)
      throw new Error('Для уведомлений обновите Telegram.')
    const allowed = await new Promise<boolean>((resolve) =>
      telegram!.requestWriteAccess!(resolve),
    )
    if (!allowed) throw new Error('Telegram не разрешил отправку сообщений.')
  }
  const result = await call<{ settings: Preferences }>('preferences', {
    action: 'save',
    ...s,
  })
  apply(result.settings)
}
export async function exportData(cars: Vehicle[]) {
  const vehicles = []
  for (const car of cars) {
    const expenses = [],
      mileage = [],
      service = []
    let cursor: ExpenseCursor | null = null
    do {
      const page = await expensesApi.list({ vehicleId: car.id }, cursor)
      expenses.push(...page.expenses)
      cursor = page.next
    } while (cursor)
    let reading: Cursor | null = null
    do {
      const page = await api.history(car.id, reading)
      mileage.push(...page.entries)
      reading = page.next
    } while (reading)
    let record: ServiceCursor | null = null
    do {
      const page = await api.serviceRecords(car.id, { before: record })
      service.push(...page.records)
      record = page.next
    } while (record)
    const { lists } = await call<{ lists: unknown[] }>('parts', {
      action: 'lists',
      vehicleId: car.id,
    })
    vehicles.push({ car, expenses, mileage, service, lists })
  }
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      expenseCategories: (await expensesApi.categories()).categories,
      serviceCategories: (await api.serviceCategories()).categories,
      vehicles,
    },
    null,
    2,
  )
}
