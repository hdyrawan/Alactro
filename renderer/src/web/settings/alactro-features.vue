<template>
  <div class="layout-column">
    <div class="p-3">
      <div class="mb-2 text-base text-gray-300">Alactro — Modular Features</div>
      <p class="mb-3 text-xs text-gray-500">
        Toggle each add-on independently. All features are read-only and
        ToS-safe.
      </p>
      <div class="flex flex-col gap-2">
        <ui-checkbox v-model="waystoneRisk">Waystone Risk</ui-checkbox>
        <ui-checkbox v-model="statPresets">Stat Presets</ui-checkbox>
        <ui-checkbox v-model="tradeToast">
          Trade Toast
          <span class="text-xs text-gray-500">(reads Client.txt)</span>
        </ui-checkbox>
        <ui-checkbox v-model="merchantHelper">Merchant Helper</ui-checkbox>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent } from "vue";
import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import { configProp, configModelValue } from "./utils";

export default defineComponent({
  name: "Alactro",
  components: { UiCheckbox },
  props: configProp(),
  setup(props) {
    const features = () => props.config.features;
    return {
      waystoneRisk: configModelValue(features, "waystoneRisk"),
      statPresets: configModelValue(features, "statPresets"),
      tradeToast: configModelValue(features, "tradeToast"),
      merchantHelper: configModelValue(features, "merchantHelper"),
    };
  },
});
</script>
