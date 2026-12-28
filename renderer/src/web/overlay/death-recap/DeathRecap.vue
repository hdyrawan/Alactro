<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
      <span class="font-semibold">{{ t("Death Recap") }}</span>
      <button v-if="recent.length" class="btn px-2" @click="clear">
        {{ t("Clear") }}
      </button>
    </div>

    <p v-if="!recent.length" class="text-sm text-gray-400">
      {{ t("No deaths recorded yet.") }}
    </p>

    <div v-else class="flex max-h-64 flex-col gap-1 overflow-y-auto text-sm">
      <div
        v-for="entry in recent"
        :key="entry.id"
        class="flex flex-col gap-0.5 border-b border-gray-700 pb-1 last:border-b-0"
      >
        <div class="flex items-baseline justify-between gap-2">
          <span class="truncate font-medium text-red-300">
            {{ entry.death.character || t("Unknown character") }}
            <span v-if="entry.death.level" class="font-normal text-gray-400">
              {{ t("lvl {0}", [String(entry.death.level)]) }}
            </span>
          </span>
          <span class="font-variant-numeric whitespace-nowrap text-gray-500">
            {{ formatTime(entry.death.at) }}
          </span>
        </div>

        <div class="flex items-baseline justify-between gap-2 text-gray-400">
          <span class="truncate">
            <template v-if="entry.death.area">
              {{ entry.death.area
              }}<template v-if="entry.death.areaLevel">
                ({{
                  t("area lvl {0}", [String(entry.death.areaLevel)])
                }})</template
              >
            </template>
            <template v-else>{{ t("Unknown area") }}</template>
          </span>
          <span
            v-if="entry.death.cause"
            class="truncate text-right text-orange-300"
            :title="entry.death.cause"
          >
            {{ entry.death.cause }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useDeathRecap } from "./useDeathRecap";

const { t } = useI18n();
const { entries, clear } = useDeathRecap();

// Most recent death first.
const recent = computed(() => [...entries.value].reverse());

function formatTime(at: number): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
</script>
