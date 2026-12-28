<template>
  <widget :config="config" move-handles="corners">
    <rate-meter
      v-if="enabled"
      class="w-56 rounded bg-gray-900 p-2 text-gray-100"
    />
  </widget>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import Widget from "@/web/overlay/Widget.vue";
import type { WidgetSpec } from "@/web/overlay/interfaces";
import { AppConfig } from "@/web/Config";
import RateMeter from "./RateMeter.vue";
import type { RateMeterWidget } from "./types";

export default defineComponent({
  widget: {
    type: "rate-meter",
    instances: "single",
    initInstance: (): RateMeterWidget => ({
      wmId: 0,
      wmType: "rate-meter",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 6, y: 16 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, RateMeter },
  props: {
    config: {
      type: Object as PropType<RateMeterWidget>,
      required: true,
    },
  },
  setup() {
    // Read-only feature flag. Cast keeps this type-clean before the orchestrator
    // adds `rateMeter` to Config.features; absent until then -> widget stays hidden.
    const enabled = computed(
      () =>
        (AppConfig().features as Record<string, boolean | undefined>)
          .rateMeter ?? false,
    );
    return { enabled };
  },
});
</script>
