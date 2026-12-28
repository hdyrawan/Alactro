<template>
  <widget :config="config" move-handles="corners">
    <currency-trends
      v-if="enabled"
      class="w-72 rounded bg-gray-900 p-2 text-gray-100"
    />
  </widget>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import Widget from "@/web/overlay/Widget.vue";
import type { WidgetSpec } from "@/web/overlay/interfaces";
import { AppConfig } from "@/web/Config";
import CurrencyTrends from "./CurrencyTrends.vue";
import type { CurrencyTrendsWidget } from "./types";

export default defineComponent({
  widget: {
    type: "currency-trends",
    instances: "single",
    initInstance: (): CurrencyTrendsWidget => ({
      wmId: 0,
      wmType: "currency-trends",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 8, y: 16 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, CurrencyTrends },
  props: {
    config: {
      type: Object as PropType<CurrencyTrendsWidget>,
      required: true,
    },
  },
  setup() {
    // Read-only feature flag. Cast keeps this type-clean before the orchestrator
    // adds `currencyTrends` to Config.features; absent until then -> stays hidden.
    const enabled = computed(
      () =>
        (AppConfig().features as Record<string, boolean | undefined>)
          .currencyTrends ?? false,
    );
    return { enabled };
  },
});
</script>
