<script setup lang="ts">
const paths = {
  bell: 'M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3ZM10 21h4',
  send: 'M3 11 21 3l-5 18-5-7-8-3ZM11 14 21 3',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3l-1 2M12 17v.5',
  cart: 'M2 3h3l3 13h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M19 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  wrench:
    'M21 7a6 6 0 0 1-8 6L6 20a2 2 0 0 1-3-3l7-7a6 6 0 0 1 7-8l-4 4 4 4 4-4Z',
  gauge: 'M3 19a10 10 0 1 1 18 0H3ZM12 15l5-6M6 13h1M12 7v1',
  arrow: 'M9 6l6 6-6 6',
  close: 'M6 6l12 12M6 18L18 6',
  car: 'M3 17v-6l3-6h12l3 6v6H3ZM3 11h18M6 14h2m8 0h2M4 17v2m16-2v2',
  clock: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  plus: 'M4 12h16M12 4v16',
  coins:
    'M3 6a6 3 0 1 0 12 0 6 3 0 1 0-12 0M3 6v11q0 3 8 3M3 11q0 3 8 3M15 6v4M11 13a5 2.5 0 1 0 10 0 5 2.5 0 1 0-10 0M11 13v6q5 4 10 0v-6',
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  settings:
    'M9 4l1-2h4l1 2 2 1 3-.1 2 4-2 2v2l2 2-2 4-3-.1-2 1-1 2h-4l-1-2-2-1-3 .1-2-4 2-2v-2L2 9l2-4 3 .1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  refresh: 'M3 10a9 9 0 0 1 17-2M20 3v5h-5M21 14a9 9 0 0 1-17 2M4 21v-5h5',
  oil: 'M2 7l5 3h7l3 2 4-3 2 2-3 1-5 6H6v-5l-4-2ZM10 10V6M7 6h6M21 16v2',
  filter:
    'M4 5a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 5v14q8 6 16 0V5M8 8v12M12 8v13M16 8v12',
  brake:
    'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 6h.1M6 12h.1M12 18h.1M18 12h.1',
}

defineProps<{ name: keyof typeof paths }>()
</script>
<template>
  <svg aria-hidden="true" viewBox="0 0 24 24"><path :d="paths[name]" /></svg>
</template>
