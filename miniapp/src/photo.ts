export const photoUrl = (data: string) => 'data:image/jpeg;base64,' + data
export async function compressPhoto(file: File) {
  if (file.size > 25 * 1024 * 1024) throw new Error('Выберите файл до 25 МБ.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    const longest = Math.max(image.naturalWidth, image.naturalHeight)
    for (const limit of [1200, 960, 720, 540, 360]) {
      const scale = Math.min(1, limit / longest)
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      if (!context) throw new Error()
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.85, 0.68, 0.5]) {
        const data = canvas.toDataURL('image/jpeg', quality).split(',')[1]
        if (data && data.length <= 60000) return data
      }
    }
  } catch {
    throw new Error('Не удалось открыть фото. Попробуйте JPEG или PNG.')
  } finally {
    URL.revokeObjectURL(url)
  }
  throw new Error('Не удалось сжать фото. Выберите другой снимок.')
}
