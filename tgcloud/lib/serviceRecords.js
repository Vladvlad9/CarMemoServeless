import { EndpointError } from 'sdk';

export function requireValid(condition, message, code = 'INVALID_SERVICE_RECORD') {
  if (!condition) throw new EndpointError(message, { code });
}

export function validId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function ownerId(ctx) {
  const id = ctx.initData?.user?.id;
  requireValid(validId(id), 'Откройте приложение через Telegram', 'USER_REQUIRED');
  return id;
}

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateRecord(input) {
  const { vehicleId, categoryId, previousRecordId, title, mileage, serviceDate,
    partsCost, laborCost, currency, notes, intervalKm, intervalMonths } = input;
  requireValid(validId(vehicleId) && validId(categoryId), 'Укажите автомобиль и категорию');
  requireValid(previousRecordId == null || validId(previousRecordId), 'Проверьте предыдущую запись');
  requireValid(typeof title === 'string' && title.trim() && title.length <= 160,
    'Укажите название работы до 160 символов');
  requireValid(Number.isInteger(mileage) && mileage >= 0 && mileage <= 9999999, 'Проверьте пробег');
  requireValid(validDate(serviceDate), 'Укажите дату в формате ГГГГ-ММ-ДД');
  requireValid([partsCost, laborCost].every(value => value == null ||
    (Number.isSafeInteger(value) && value >= 0)), 'Укажите стоимость целым числом в минимальных единицах валюты');
  requireValid((currency == null && partsCost == null && laborCost == null) ||
    (typeof currency === 'string' && /^[a-zA-Z]{3}$/.test(currency)), 'Укажите трёхбуквенный код валюты');
  requireValid(notes == null || (typeof notes === 'string' && notes.length <= 2000),
    'Комментарий должен содержать не более 2000 символов');
  requireValid([intervalKm, intervalMonths].every(value => value == null || validId(value)),
    'Интервал должен быть положительным целым числом');
}

export function toRecord(row) {
  return {
    purchasedParts: JSON.parse(row.purchased_parts ?? '[]'),
    id: row.id, vehicleId: row.vehicle_id, categoryId: row.category_id,
    previousRecordId: row.previous_record_id, title: row.title, mileage: row.mileage,
    serviceDate: row.service_date, partsCost: row.parts_cost, laborCost: row.labor_cost,
    currency: row.currency, notes: row.notes, intervalKm: row.interval_km,
    intervalMonths: row.interval_months, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}
