<template>
  <widget :config="config" move-handles="corners">
    <session-analytics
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
import SessionAnalytics from "./SessionAnalytics.vue";
import type { SessionAnalyticsWidget } from "./types";

export default defineComponent({
  widget: {
    type: "session-analytics",
    instances: "single",
    initInstance: (): SessionAnalyticsWidget => ({
      wmId: 0,
      wmType: "session-analytics",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 4, y: 24 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, SessionAnalytics },
  props: {
    config: {
      type: Object as PropType<SessionAnalyticsWidget>,
      required: true,
    },
  },
  setup() {
    // `sessionAnalytics` is read defensively: the orchestrator adds the typed
    // `features.sessionAnalytics` flag (Config.ts default + upgrade) when wiring
    // this widget in. Until then it reads as `false` and the panel stays hidden.
    return {
      enabled: computed(
        () =>
          (AppConfig().features as Record<string, boolean>).sessionAnalytics ??
          false,
      ),
    };
  },
});
</script>
