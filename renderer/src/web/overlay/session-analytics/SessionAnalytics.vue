<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
      <span class="font-semibold">{{ t("Session") }}</span>
      <button v-if="stats.mapRuns" class="btn px-2" @click="reset">
        {{ t("Reset") }}
      </button>
    </div>

    <div class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
      <span class="text-gray-400">{{ t("Maps") }}</span>
      <span class="text-right font-medium">{{ stats.mapRuns }}</span>

      <span class="text-gray-400">{{ t("Maps / hr") }}</span>
      <span class="text-right font-medium">{{ mapsPerHour }}</span>

      <span class="text-gray-400">{{ t("Session") }}</span>
      <span class="text-right font-medium">{{
        formatDuration(stats.activeSessionMs)
      }}</span>

      <span class="text-gray-400">{{ t("Avg / map") }}</span>
      <span class="text-right font-medium">{{
        formatDuration(stats.avgMapMs)
      }}</span>

      <template v-if="stats.currentMapId">
        <span class="text-gray-400">{{ t("Current") }}</span>
        <span
          class="truncate text-right font-medium"
          :title="stats.currentMapId"
        >
          {{ formatDuration(stats.currentMapElapsedMs) }}
        </span>
      </template>
    </div>

    <p v-if="!stats.mapRuns" class="text-sm text-gray-400">
      {{ t("No maps run yet.") }}
    </p>

    <div
      v-else
      class="flex max-h-48 flex-col gap-1 overflow-y-auto text-sm"
    >
      <div
        v-for="run in recentMaps"
        :key="run.startedAt"
        class="flex items-baseline justify-between gap-2 border-b border-gray-700 pb-1 last:border-b-0"
      >
        <span class="truncate">
          {{ run.mapId }}
          <span class="font-normal text-gray-500">
            {{ t("area lvl {0}", [String(run.areaLevel)]) }}
          </span>
        </span>
        <span
          class="font-variant-numeric whitespace-nowrap text-gray-400"
        >
          {{ formatDuration(run.durationMs) }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useSessionAnalytics } from "./useSessionAnalytics";

const { t } = useI18n();
const { stats, reset } = useSessionAnalytics();

// Most recent map first.
const recentMaps = computed(() => [...stats.value.maps].reverse());
const mapsPerHour = computed(() => stats.value.mapsPerHour.toFixed(1));

function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "0:00";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}
</script>
