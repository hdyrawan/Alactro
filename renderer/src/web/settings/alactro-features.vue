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
        <ui-checkbox v-model="suggestedValue">Suggested Value</ui-checkbox>
        <ui-checkbox v-model="currencyCalc">Currency Calculator</ui-checkbox>
        <ui-checkbox v-model="regexGen">Regex Generator</ui-checkbox>
        <ui-checkbox v-model="savedSearches">Saved Searches</ui-checkbox>
        <ui-checkbox v-model="netWorth">Character Value (reads your characters)</ui-checkbox>
        <ui-checkbox v-model="rateMeter">Trade Budget Meter</ui-checkbox>
        <ui-checkbox v-model="deathRecap">Death Recap (reads Client.txt)</ui-checkbox>
        <ui-checkbox v-model="pseudoStats">Pseudo-stat Summary</ui-checkbox>
        <ui-checkbox v-model="campaignNotes">Campaign Notes (reads Client.txt)</ui-checkbox>
        <ui-checkbox v-model="sessionAnalytics">Session Analytics (reads Client.txt)</ui-checkbox>
        <ui-checkbox v-model="currencyTrends">Currency Trends</ui-checkbox>
        <ui-checkbox v-model="pobUpgrade">PoB Upgrade Check</ui-checkbox>
        <ui-checkbox v-model="mapNotes">Map Notes (reads Client.txt)</ui-checkbox>
        <ui-checkbox v-model="whisperLog">Whisper Log (reads Client.txt)</ui-checkbox>
      </div>

      <div class="mt-4 border-t border-gray-800 pt-3">
        <div class="mb-1 text-sm text-gray-400">Widget toggle hotkeys</div>
        <p class="mb-2 text-xs text-gray-500">
          Optional: bind a key to show/hide an overlay widget. Click a field and
          press the keys; press Backspace to clear.
        </p>
        <div class="flex flex-col gap-1">
          <div
            v-for="w in widgetHotkeys"
            :key="w.type"
            class="flex items-center justify-between gap-2"
          >
            <span class="text-sm text-gray-300">{{ w.label }}</span>
            <hotkey-input v-model="w.model.value" class="w-40" />
          </div>
        </div>
      </div>

      <div class="mt-4 border-t border-gray-800 pt-3">
        <div class="mb-1 text-sm text-gray-400">Settings backup</div>
        <button class="btn mb-2" @click="exportConfig">{{ copyLabel }}</button>
        <textarea
          v-model="importText"
          class="mb-1 h-16 w-full rounded bg-gray-900 p-1 text-xs"
          placeholder="Paste exported settings JSON, then Import"
        ></textarea>
        <div class="flex items-center gap-2">
          <button class="btn" @click="importConfig">Import</button>
          <span v-if="importError" class="text-xs text-red-400">{{
            importError
          }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref } from "vue";
import UiCheckbox from "@/web/ui/UiCheckbox.vue";
import HotkeyInput from "./HotkeyInput.vue";
import {
  configProp,
  configModelValue,
  _configModelValue,
  findWidget,
} from "./utils";

// The fork's toggleable overlay widgets, with human labels for the hotkey rows.
const TOGGLE_WIDGETS: Array<{ type: string; label: string }> = [
  { type: "rate-meter", label: "Trade Budget Meter" },
  { type: "death-recap", label: "Death Recap" },
  { type: "campaign-notes", label: "Campaign Notes" },
  { type: "session-analytics", label: "Session Analytics" },
  { type: "currency-trends", label: "Currency Trends" },
  { type: "map-notes", label: "Map Notes" },
  { type: "whisper-log", label: "Whisper Log" },
];

export default defineComponent({
  name: "Alactro",
  components: { UiCheckbox, HotkeyInput },
  props: configProp(),
  setup(props) {
    const features = () => props.config.features;

    const copyLabel = ref("Export to clipboard");
    const importText = ref("");
    const importError = ref("");

    function exportConfig() {
      try {
        navigator.clipboard?.writeText(
          JSON.stringify(props.config, null, 2),
        );
        copyLabel.value = "Copied";
        setTimeout(() => (copyLabel.value = "Export to clipboard"), 1500);
      } catch {
        copyLabel.value = "Clipboard unavailable";
      }
    }

    function importConfig() {
      importError.value = "";
      try {
        const parsed = JSON.parse(importText.value);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("not an object");
        }
        // Drop prototype-polluting keys before merging, only accept keys the
        // default config defines, and require the pasted value to match the
        // current value's shape — so a blob cannot inject unknown fields or
        // swap a type (e.g. an array config into a number) and corrupt state.
        const target = props.config as unknown as Record<string, unknown>;
        const allowed = new Set(Object.keys(props.config));
        for (const [key, value] of Object.entries(parsed)) {
          if (key === "__proto__" || key === "constructor" || key === "prototype") {
            continue;
          }
          if (!allowed.has(key)) continue;
          const current = target[key];
          const sameShape =
            typeof value === typeof current &&
            Array.isArray(value) === Array.isArray(current);
          if (sameShape) {
            target[key] = value;
          }
        }
        importText.value = "";
      } catch {
        importError.value = "Invalid settings JSON";
      }
    }

    // Build one toggle-hotkey model per present overlay widget. A widget that is
    // not in the config (not yet created) is skipped rather than shown blank.
    const widgetHotkeys = TOGGLE_WIDGETS.flatMap(({ type, label }) => {
      const widget = findWidget(type, props.config);
      return widget
        ? [{ type, label, model: _configModelValue(widget, "toggleKey") }]
        : [];
    });

    return {
      copyLabel,
      importText,
      importError,
      exportConfig,
      importConfig,
      widgetHotkeys,
      waystoneRisk: configModelValue(features, "waystoneRisk"),
      statPresets: configModelValue(features, "statPresets"),
      tradeToast: configModelValue(features, "tradeToast"),
      merchantHelper: configModelValue(features, "merchantHelper"),
      suggestedValue: configModelValue(features, "suggestedValue"),
      currencyCalc: configModelValue(features, "currencyCalc"),
      regexGen: configModelValue(features, "regexGen"),
      savedSearches: configModelValue(features, "savedSearches"),
      netWorth: configModelValue(features, "netWorth"),
      rateMeter: configModelValue(features, "rateMeter"),
      deathRecap: configModelValue(features, "deathRecap"),
      pseudoStats: configModelValue(features, "pseudoStats"),
      campaignNotes: configModelValue(features, "campaignNotes"),
      sessionAnalytics: configModelValue(features, "sessionAnalytics"),
      currencyTrends: configModelValue(features, "currencyTrends"),
      pobUpgrade: configModelValue(features, "pobUpgrade"),
      mapNotes: configModelValue(features, "mapNotes"),
      whisperLog: configModelValue(features, "whisperLog"),
    };
  },
});
</script>
