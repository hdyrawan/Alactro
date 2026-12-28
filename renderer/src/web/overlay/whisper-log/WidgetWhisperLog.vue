<template>
  <widget :config="config" move-handles="corners">
    <whisper-log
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
import WhisperLog from "./WhisperLog.vue";
import type { WhisperLogWidget } from "./types";

export default defineComponent({
  widget: {
    type: "whisper-log",
    instances: "single",
    initInstance: (): WhisperLogWidget => ({
      wmId: 0,
      wmType: "whisper-log",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 4, y: 32 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, WhisperLog },
  props: {
    config: {
      type: Object as PropType<WhisperLogWidget>,
      required: true,
    },
  },
  setup() {
    // `whisperLog` is read defensively: the orchestrator adds the typed
    // `features.whisperLog` flag (Config.ts default + upgrade) when wiring this
    // widget in. Until then it reads as `false` and the panel stays hidden.
    return {
      enabled: computed(
        () =>
          (AppConfig().features as Record<string, boolean>).whisperLog ?? false,
      ),
    };
  },
});
</script>
