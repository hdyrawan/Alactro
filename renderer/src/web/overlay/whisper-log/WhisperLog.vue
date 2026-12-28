<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
      <span class="font-semibold">{{ t("Whispers") }}</span>
      <button
        v-if="entries.length"
        class="whitespace-nowrap rounded bg-gray-700 px-2 py-0.5 text-sm hover:bg-gray-600"
        @click="clear"
      >
        {{ t("Clear") }}
      </button>
    </div>

    <p v-if="!entries.length" class="text-sm text-gray-500">
      {{ t("No whispers yet.") }}
    </p>

    <div v-else class="flex max-h-72 flex-col gap-1 overflow-y-auto">
      <div
        v-for="e in entries"
        :key="e.id"
        class="flex flex-col gap-0.5 border-b border-gray-800 pb-1 last:border-b-0 last:pb-0"
      >
        <div class="flex items-baseline justify-between gap-2">
          <span class="truncate font-medium text-amber-200">
            {{ e.whisper.player }}
          </span>
          <span class="whitespace-nowrap text-xs text-gray-500">
            {{ clock(e.whisper.ts || e.receivedAt) }}
          </span>
        </div>
        <div class="flex items-baseline justify-between gap-2 text-sm">
          <span class="truncate text-gray-200" :title="e.whisper.item">
            {{ e.whisper.item }}
          </span>
          <span
            v-if="e.whisper.price"
            class="whitespace-nowrap text-gray-300"
          >
            {{ e.whisper.price.amount }} {{ e.whisper.price.currency }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useWhisperLog } from "./useWhisperLog";

const { t } = useI18n();
const { entries, clear } = useWhisperLog();

/** Short local clock (HH:MM) for an epoch-millis timestamp. */
function clock(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
</script>
