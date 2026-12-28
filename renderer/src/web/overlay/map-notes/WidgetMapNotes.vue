<template>
  <widget :config="config" move-handles="corners">
    <map-notes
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
import MapNotes from "./MapNotes.vue";
import type { MapNotesWidget } from "./types";

export default defineComponent({
  widget: {
    type: "map-notes",
    instances: "single",
    initInstance: (): MapNotesWidget => ({
      wmId: 0,
      wmType: "map-notes",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 4, y: 32 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, MapNotes },
  props: {
    config: {
      type: Object as PropType<MapNotesWidget>,
      required: true,
    },
  },
  setup() {
    // `mapNotes` is read defensively: the orchestrator adds the typed
    // `features.mapNotes` flag (Config.ts default + upgrade) when wiring this
    // widget in. Until then it reads as `false` and the panel stays hidden.
    return {
      enabled: computed(
        () =>
          (AppConfig().features as Record<string, boolean>).mapNotes ?? false,
      ),
    };
  },
});
</script>
