<template>
  <widget :config="config" move-handles="corners">
    <net-worth
      v-if="enabled"
      class="w-72 rounded bg-gray-900 p-2 text-gray-100"
    />
  </widget>
</template>

<script lang="ts">
import { defineComponent, PropType, computed } from "vue";
import Widget from "@/web/overlay/Widget.vue";
import type { WidgetSpec, NetWorthWidget } from "@/web/overlay/interfaces";
import { AppConfig } from "@/web/Config";
import NetWorth from "./NetWorth.vue";

export default defineComponent({
  widget: {
    type: "net-worth",
    instances: "single",
    initInstance: (): NetWorthWidget => ({
      wmId: 0,
      wmType: "net-worth",
      wmTitle: "",
      wmWants: "hide",
      wmZorder: null,
      wmFlags: ["invisible-on-blur"],
      anchor: { pos: "tl", x: 4, y: 16 },
    }),
  } satisfies WidgetSpec,
  components: { Widget, NetWorth },
  props: {
    config: {
      type: Object as PropType<NetWorthWidget>,
      required: true,
    },
  },
  setup() {
    return {
      enabled: computed(() => AppConfig().features.netWorth),
    };
  },
});
</script>
