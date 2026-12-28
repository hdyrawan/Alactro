<template>
  <widget :config="config" move-handles="corners">
    <death-recap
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
import DeathRecap from "./DeathRecap.vue";
import type { DeathRecapWidget } from "./types";

export default defineComponent({
  widget: {
    type: "death-recap",
    instances: "single",
    initInstance: (): DeathRecapWidget => ({
      wmId: 0,
      wmType: "death-recap",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 4, y: 24 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, DeathRecap },
  props: {
    config: {
      type: Object as PropType<DeathRecapWidget>,
      required: true,
    },
  },
  setup() {
    // `deathRecap` is read defensively: the orchestrator adds the typed
    // `features.deathRecap` flag (Config.ts default + upgrade) when wiring this
    // widget in. Until then it reads as `false` and the panel stays hidden.
    return {
      enabled: computed(
        () =>
          (AppConfig().features as Record<string, boolean>).deathRecap ?? false,
      ),
    };
  },
});
</script>
