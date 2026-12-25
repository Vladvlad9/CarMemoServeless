import type {
  Profile,
  Inventory,
  GarageAction,
  ServiceCategory,
  ServiceCursor,
  ServiceInput,
  PurchasedPart,
  ServiceInterval,
  ServiceRecord,
  Vehicle,
  VehicleInput,
  Photo,
  Cursor,
  Reading,
  UserPage,
} from './types'

interface WebApp {
  ready(): void
  requestWriteAccess?: (callback: (allowed: boolean) => void) => void
  initData: string
  Serverless?: {
    call<T>(
      name: string,
      input: object,
      callback: (
        error: { type: string; message: string } | null,
        result: T,
      ) => void,
    ): void
  }
}
declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp }
  }
}
export const telegram = window.Telegram?.WebApp
export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Не удалось выполнить запрос.'
}
export function call<T>(endpoint: string, input: object): Promise<T> {
  return new Promise((resolve, reject) => {
    const sdk = telegram?.Serverless
    if (!telegram?.initData || !sdk)
      return reject(new Error('Откройте CarMemo в Telegram'))
    const timer = setTimeout(
      () =>
        reject(
          new Error('Нет ответа. Откройте гараж заново и проверьте данные.'),
        ),
      20000,
    )
    try {
      sdk.call<T>(endpoint, input, (error, result) => {
        clearTimeout(timer)
        if (error || !result)
          reject(
            new Error(
              error?.type === 'ENDPOINT_ERROR'
                ? error.message
                : 'Проверьте соединение и повторите попытку.',
            ),
          )
        else resolve(result)
      })
    } catch (error) {
      clearTimeout(timer)
      reject(error)
    }
  })
}
export const api = {
  serviceIntervals: (vehicleId: number) =>
    call<{ intervals: ServiceInterval[] }>('getServiceIntervals', {
      vehicleId,
    }),
  serviceCategories: () =>
    call<{ categories: ServiceCategory[] }>('getServiceCategories', {}),
  purchasedParts: (vehicleId: number) =>
    call<{ parts: PurchasedPart[] }>('parts', {
      action: 'purchased',
      vehicleId,
    }),
  createServiceRecord: (input: ServiceInput & { purchasedPartIds: number[] }) =>
    call<{ record: ServiceRecord }>('createServiceRecord', input),
  serviceRecord: (id: number) =>
    call<{ record: ServiceRecord }>('getServiceRecord', { id }),
  serviceRecords: (
    vehicleId: number,
    options: { categoryId?: number; before?: ServiceCursor | null } = {},
  ) =>
    call<{ records: ServiceRecord[]; next: ServiceCursor | null }>(
      'getServiceRecords',
      { vehicleId, ...options },
    ),
  profile: () => call<Profile>('ensureUser', {}),
  users: (page: number) => call<UserPage>('adminUsers', { page }),
  manage: (action: GarageAction, id: number) =>
    call<Inventory>('garage', { action, id }),
  edit: (id: number, input: Omit<VehicleInput, 'mileage'>) =>
    call<{ car: Vehicle }>('garage', { ...input, action: 'edit', id }),
  list: () => call<Inventory>('garage', { action: 'list' }),
  add: (input: VehicleInput) =>
    call<{ car: Vehicle }>('garage', { action: 'add', ...input }),
  update: (id: number, mileage: number) =>
    call<{ car: Vehicle }>('garage', { action: 'update', id, mileage }),
  history: (id: number, before: Cursor | null) =>
    call<{ entries: Reading[]; next: Cursor | null }>('garage', {
      action: 'history',
      id,
      before,
    }),
  photo: (id: number) => call<Photo>('vehiclePhoto', { action: 'get', id }),
  savePhoto: (id: number, data: string | null) =>
    call<{ ok: true }>('vehiclePhoto', {
      action: data ? 'put' : 'remove',
      id,
      data,
    }),
}
