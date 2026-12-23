export const km = (value: number) => value.toLocaleString('ru-RU') + ' км'
export const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
