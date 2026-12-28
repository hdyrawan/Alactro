<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
      <span class="font-semibold">{{ t("Campaign") }}</span>
      <span class="whitespace-nowrap text-sm text-gray-400">{{
        actLabel
      }}</span>
    </div>

    <div class="flex flex-col gap-0.5">
      <span class="truncate font-medium text-amber-200">
        {{ note.zone }}
        <span v-if="!selection.known" class="font-normal text-gray-500">
          {{ t("(no note yet)") }}
        </span>
      </span>
      <p class="text-sm text-gray-300">{{ note.note }}</p>
    </div>

    <div v-if="selection.unlockedGems.length" class="flex flex-col gap-0.5">
      <span class="text-xs uppercase tracking-wide text-gray-500">
        {{ t("Gems / setup") }}
      </span>
      <div
        v-for="(gem, i) in selection.unlockedGems"
        :key="`${gem.level}:${gem.gem}`"
        class="flex items-baseline gap-1 text-sm"
        :class="
          i === selection.unlockedGems.length - 1
            ? 'text-green-300'
            : 'text-gray-400'
        "
        :title="gem.note"
      >
        <span class="font-variant-numeric whitespace-nowrap text-gray-500">
          {{ t("lvl {0}", [String(gem.level)]) }}
        </span>
        <span class="truncate">{{ gem.gem }}</span>
      </div>
    </div>

    <p v-if="selection.nextGem" class="truncate text-sm text-gray-500">
      {{ t("Next at lvl {0}:", [String(selection.nextGem.level)]) }}
      {{ selection.nextGem.gem }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useCampaignNotes } from "./useCampaignNotes";

const { t } = useI18n();
const { state } = useCampaignNotes();

const selection = computed(() => state.value.selection);
const note = computed(() => selection.value.note);

const actLabel = computed(() => {
  const act = note.value.act;
  const parts: string[] = [];
  if (act > 0) parts.push(t("Act {0}", [String(act)]));
  parts.push(t("lvl {0}", [String(selection.value.level)]));
  return parts.join(" · ");
});
</script>
