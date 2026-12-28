<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-baseline justify-between">
      <span class="font-semibold">{{ t("Currency Trends") }}</span>
      <span class="text-xs text-gray-500">{{ t("vs Divine / Exalted") }}</span>
    </div>

    <p v-if="!hasRates" class="text-sm text-gray-400">
      {{ t("Run a price check to load economy data, then rates appear here.") }}
    </p>

    <template v-else>
      <!-- Rate rows -->
      <div class="flex flex-col gap-0.5">
        <div class="flex items-baseline text-xs text-gray-500">
          <span class="flex-1">{{ t("Currency") }}</span>
          <span class="w-14 text-right">{{ t("/div") }}</span>
          <span class="w-14 text-right">{{ t("/ex") }}</span>
          <span class="w-20 text-right">{{ t("7d") }}</span>
        </div>

        <div
          v-for="row in model.rows"
          :key="row.id"
          class="flex items-center border-t border-gray-800 py-0.5"
        >
          <div class="flex min-w-0 flex-1 items-center gap-1">
            <img
              v-if="row.icon"
              :src="row.icon"
              :alt="row.label"
              class="h-5 w-5 shrink-0"
            />
            <span class="truncate text-sm">{{ row.label }}</span>
          </div>

          <span class="w-14 whitespace-nowrap text-right text-sm tabular-nums">
            <template v-if="row.id === 'divine'">
              <span class="text-gray-600">{{ t("base") }}</span>
            </template>
            <template v-else>{{ fmtRate(row.ratePerDivine) }}</template>
          </span>

          <span
            class="w-14 whitespace-nowrap text-right text-sm tabular-nums text-gray-400"
          >
            {{ fmtRate(row.ratePerExalted) }}
          </span>

          <span class="flex w-20 items-center justify-end gap-1">
            <template v-if="row.hasTrend">
              <span class="flex flex-col items-end leading-none">
                <span class="flex items-center">
                  <i
                    v-if="row.direction === 'up'"
                    class="fas fa-angle-double-up pr-0.5 text-green-500"
                  />
                  <i
                    v-else-if="row.direction === 'down'"
                    class="fas fa-angle-double-down pr-0.5 text-red-600"
                  />
                  <span v-else class="pr-0.5 text-gray-600">±</span>
                  <span class="text-xs tabular-nums">{{
                    fmtPercent(row.changePercent)
                  }}</span>
                </span>
              </span>
              <span class="h-5 w-8 shrink-0">
                <vue-apexcharts
                  type="area"
                  width="32"
                  height="20"
                  :options="sparkOptions(row)"
                  :series="[{ data: row.points }]"
                />
              </span>
            </template>
            <span v-else class="text-xs text-gray-600">{{ t("n/a") }}</span>
          </span>
        </div>
      </div>

      <p v-if="!model.anyTrend" class="text-xs text-gray-500">
        {{ t("Multi-day trend is not available from the loaded data yet.") }}
      </p>
    </template>

    <!-- Recent checks history -->
    <div class="mt-1 flex flex-col gap-0.5">
      <span class="text-xs font-semibold uppercase tracking-wide text-gray-500">{{
        t("Recent checks")
      }}</span>
      <p v-if="!history.length" class="text-xs text-gray-600">
        {{ t("No recent checks yet.") }}
      </p>
      <div
        v-for="rec in recentChecks"
        :key="rec.id"
        class="flex items-baseline justify-between gap-2 text-xs"
      >
        <span class="truncate text-gray-300">{{ rec.name }}</span>
        <span class="flex shrink-0 items-baseline gap-1 tabular-nums">
          <span class="text-gray-200">{{ fmtRate(rec.value) }} {{ rec.currency }}</span>
          <span class="text-gray-600">{{ fmtTime(rec.checkedAt) }}</span>
        </span>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import VueApexcharts from "vue3-apexcharts";
import {
  usePoeninja,
  DivCurrency,
  displayRounding,
} from "@/web/background/Prices";
import { buildCurrencyTrends } from "./currency-trends";
import { useCheckHistory } from "./useCheckHistory";
import type { CurrencyDescriptor, CurrencyTrendRow, SparklineInput } from "./types";

/** How many recent checks to show in the compact list. */
const RECENT_LIMIT = 6;

export default defineComponent({
  components: { VueApexcharts },
  setup() {
    const { t } = useI18n();
    const {
      ratesByCurrency,
      availableCoreCurrencies,
      findPriceByQuery,
      queuePricesFetch,
    } = usePoeninja();

    // Signal interest so the existing loader refreshes the economy data we read.
    // No new endpoint: this only drives the fetch the app already performs.
    onMounted(() => queuePricesFetch());

    // Only currencies the app already has full metadata for (name + icon): the
    // core currencies plus Divine as the reference. No names are invented.
    const descriptors = computed<CurrencyDescriptor[]>(() => {
      const list: CurrencyDescriptor[] = [
        {
          id: "divine",
          label: DivCurrency.text,
          icon: DivCurrency.icon,
          ref: DivCurrency.ref,
        },
      ];
      for (const currency of availableCoreCurrencies.value) {
        list.push({
          id: currency.id,
          label: currency.text,
          icon: currency.icon,
          ref: currency.ref,
        });
      }
      return list;
    });

    const rates = computed(() => ({ ...ratesByCurrency.value }));

    const sparklines = computed<Record<string, SparklineInput | undefined>>(() => {
      // Read the reactive rates snapshot so this recomputes after each economy
      // load (findPriceByQuery reads a DB refreshed alongside the rates), and
      // only look up currencies that actually have a loaded rate.
      const ratesSnapshot = ratesByCurrency.value;
      const out: Record<string, SparklineInput | undefined> = {};
      for (const descriptor of descriptors.value) {
        if (!descriptor.ref || !(descriptor.id in ratesSnapshot)) continue;
        const entry = findPriceByQuery({ ns: "ITEM", name: descriptor.ref });
        out[descriptor.id] = entry?.sparkline ?? undefined;
      }
      return out;
    });

    const model = computed(() =>
      buildCurrencyTrends(descriptors.value, rates.value, sparklines.value),
    );

    const hasRates = computed(() =>
      model.value.rows.some((row) => row.ratePerDivine !== null),
    );

    const history = useCheckHistory().list;
    const recentChecks = computed(() => history.value.slice(0, RECENT_LIMIT));

    function fmtRate(value: number | null): string {
      if (value === null) return "—";
      return displayRounding(value, true, true);
    }

    function fmtPercent(value: number | null): string {
      if (value === null) return "";
      return `${Math.abs(value)}\u2009%`;
    }

    function fmtTime(epochMs: number): string {
      return new Date(epochMs).toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    function sparkColor(row: CurrencyTrendRow): string {
      if (row.direction === "up") return "#48bb78"; // green.500
      if (row.direction === "down") return "#e53e3e"; // red.600
      return "#a0aec0"; // gray.500
    }

    function sparkOptions(row: CurrencyTrendRow) {
      const min = Math.min(...row.points);
      const max = Math.max(...row.points);
      const pad = (max - min || 1) * 0.15;
      const color = sparkColor(row);
      return {
        chart: {
          sparkline: { enabled: true },
          animations: { enabled: false },
        },
        stroke: { curve: "smooth", width: 1, colors: [color] },
        fill: { colors: [color], type: "solid", opacity: 0.18 },
        tooltip: { enabled: false },
        plotOptions: { area: { fillTo: "end" } },
        yaxis: { show: false, min: min - pad, max: max + pad },
      };
    }

    return {
      t,
      model,
      hasRates,
      history,
      recentChecks,
      fmtRate,
      fmtPercent,
      fmtTime,
      sparkOptions,
    };
  },
});
</script>
