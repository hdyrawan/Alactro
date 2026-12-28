<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
      <span class="font-semibold">{{ t("Character Value") }}</span>
      <button
        class="btn px-2"
        :disabled="busy"
        @click="loadCharacters"
      >
        {{ t("Refresh") }}
      </button>
    </div>

    <p v-if="state === 'unauthenticated'" class="text-orange-400 text-sm">
      {{ t("Sign in to the trade site in the app, then refresh.") }}
    </p>
    <p v-else-if="state === 'throttled'" class="text-orange-400 text-sm">
      {{ t("Rate limited by the server. Wait a moment, then refresh.") }}
    </p>
    <p v-else-if="state === 'unsupported'" class="text-gray-400 text-sm">
      {{ t("Character data is not available for this realm right now.") }}
    </p>

    <template v-else-if="state === 'available'">
      <div class="flex gap-1">
        <select v-model="selected" class="flex-1 bg-gray-800 rounded px-1 py-0.5">
          <option v-for="c in characters" :key="c.name" :value="c.name">
            {{ c.name }}<template v-if="c.level"> ({{ c.level }})</template>
          </option>
        </select>
        <button class="btn px-2" :disabled="busy || !selected" @click="loadItems">
          {{ t("Value") }}
        </button>
      </div>

      <p v-if="error" class="text-red-400 text-sm">{{ error }}</p>

      <template v-if="result">
        <div class="flex items-baseline justify-between border-b border-gray-700 pb-1">
          <span class="text-gray-400 text-sm">{{ t("Priced total") }}</span>
          <span class="font-semibold">{{ roundTotal(result.totalDivine) }} div</span>
        </div>
        <div class="max-h-64 overflow-y-auto flex flex-col gap-0.5 text-sm">
          <div
            v-for="(line, i) in result.lines"
            :key="i"
            class="flex items-baseline justify-between gap-2"
          >
            <span class="truncate" :class="{ 'text-gray-500': line.valueDivine === null }">
              <template v-if="line.stackSize > 1">{{ line.stackSize }}× </template>{{ line.label }}
            </span>
            <span v-if="line.valueDivine !== null" class="whitespace-nowrap">
              {{ round(line.valueDivine) }} div
            </span>
            <span v-else class="whitespace-nowrap text-gray-500">—</span>
          </div>
        </div>
        <p v-if="result.unpricedCount" class="text-gray-500 text-xs">
          {{ t("{0} item(s) have no economy price (rares, magic, currency).", [String(result.unpricedCount)]) }}
        </p>
      </template>
    </template>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref } from "vue";
import { useI18n } from "vue-i18n";
import { usePoeninja, displayRounding } from "@/web/background/Prices";
import {
  fetchCharacters,
  fetchCharacterItems,
  type ProbeState,
} from "@/web/background/CharacterApi";
import { computeNetWorth } from "./valuation";
import type {
  CharacterSummary,
  NetWorthResult,
  PriceLookup,
} from "./types";

export default defineComponent({
  setup() {
    const { t } = useI18n();
    const { findPriceByQuery } = usePoeninja();

    const state = ref<ProbeState>("unknown");
    const characters = ref<CharacterSummary[]>([]);
    const selected = ref<string>("");
    const result = ref<NetWorthResult | null>(null);
    const busy = ref(false);
    const error = ref("");

    // We look up by name only. poe.ninja stores some uniques under variants
    // (e.g. roll tiers); those won't exact-match and are left unpriced rather
    // than mispriced. A follow-up could pass a resolved variant here.
    const lookup: PriceLookup = (ns, name, variant) => {
      const price = findPriceByQuery({ ns, name, variant });
      return price ? price.primaryValue : null;
    };

    async function loadCharacters() {
      busy.value = true;
      error.value = "";
      result.value = null;
      try {
        const res = await fetchCharacters();
        state.value = res.state;
        characters.value = res.characters;
        if (res.characters.length && !selected.value) {
          selected.value = res.characters[0].name;
        }
      } finally {
        busy.value = false;
      }
    }

    async function loadItems() {
      if (!selected.value) return;
      busy.value = true;
      error.value = "";
      try {
        const items = await fetchCharacterItems(selected.value);
        result.value = computeNetWorth(items, lookup);
      } catch (err) {
        error.value = (err as Error).message;
        result.value = null;
      } finally {
        busy.value = false;
      }
    }

    return {
      t,
      state,
      characters,
      selected,
      result,
      busy,
      error,
      loadCharacters,
      loadItems,
      round: (v: number) => displayRounding(v, true),
      roundTotal: (v: number) => displayRounding(v),
    };
  },
});
</script>
