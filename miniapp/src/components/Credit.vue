<script setup lang="ts">
import type { Credit } from '../types'
defineProps<{ credit?: Credit | null }>()
</script>
<template>
  <div>
    <template v-if="credit"
      >{{ credit.author }} ·
      <a
        :href="'https://commons.wikimedia.org/?curid=' + credit.page"
        target="_blank"
        rel="noopener noreferrer"
        >Wikimedia Commons</a
      >
      ·
      <a :href="credit.url" target="_blank" rel="noopener noreferrer">{{
        credit.license
      }}</a>
      · Сжатая копия</template
    >
  </div>
</template>
