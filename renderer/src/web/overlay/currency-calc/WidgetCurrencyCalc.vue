<template>
  <widget :config="config" move-handles="corners">
    <currency-calc
      v-if="enabled"
      :rates="rates"
      base-currency="divine"
      class="w-64 rounded bg-gray-900 p-2 text-gray-100"
    />
  </widget>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import Widget from "@/web/overlay/Widget.vue";
import type { WidgetSpec, CurrencyCalcWidget } from "@/web/overlay/interfaces";
import { AppConfig } from "@/web/Config";
import { usePoeninja } from "@/web/background/Prices";
import CurrencyCalc from "./CurrencyCalc.vue";

export default defineComponent({
  widget: {
    type: "currency-calc",
    instances: "single",
    initInstance: (): CurrencyCalcWidget => ({
      wmId: 0,
      wmType: "currency-calc",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 2, y: 16 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, CurrencyCalc },
  props: {
    config: {
      type: Object as PropType<CurrencyCalcWidget>,
      required: true,
    },
  },
  setup() {
    const { ratesByCurrency } = usePoeninja();
    return {
      enabled: computed(() => AppConfig().features.currencyCalc),
      rates: computed(() => ({ ...ratesByCurrency.value })),
    };
  },
});
</script>
