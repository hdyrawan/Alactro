<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
      <span class="font-semibold">{{ t("Map Notes") }}</span>
      <span
        v-if="state.areaLevel"
        class="whitespace-nowrap text-sm text-gray-400"
      >
        {{ t("lvl {0}", [String(state.areaLevel)]) }}
      </span>
    </div>

    <div v-if="currentArea" class="flex flex-col gap-1">
      <span class="truncate font-medium text-amber-200">{{ currentLabel }}</span>
      <textarea
        v-model="draft"
        :placeholder="t('Note for this area...')"
        rows="2"
        class="w-full resize-none rounded bg-gray-800 p-1 text-sm text-gray-100"
        @keydown.enter.exact.prevent="save"
      />
      <div class="flex gap-1">
        <button
          class="rounded bg-gray-700 px-2 py-0.5 text-sm hover:bg-gray-600"
          @click="save"
        >
          {{ t("Save") }}
        </button>
        <button
          v-if="savedForCurrent"
          class="rounded px-2 py-0.5 text-sm text-gray-400 hover:text-red-300"
          @click="clearCurrent"
        >
          {{ t("Delete") }}
        </button>
      </div>
    </div>
    <p v-else class="text-sm text-gray-500">
      {{ t("Enter an area to add a note.") }}
    </p>

    <div
      v-if="others.length"
      class="flex flex-col gap-0.5 border-t border-gray-800 pt-1"
    >
      <span class="text-xs uppercase tracking-wide text-gray-500">
        {{ t("Saved notes") }}
      </span>
      <div
        v-for="n in others"
        :key="n.area"
        class="flex items-baseline justify-between gap-1 text-sm"
      >
        <span class="truncate text-gray-300" :title="n.note">
          <span class="text-amber-200">{{ n.label }}</span>: {{ n.note }}
        </span>
        <button
          class="whitespace-nowrap text-gray-500 hover:text-red-300"
          :title="t('Delete')"
          @click="store.remove(n.area)"
        >
          ×
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useMapTracker } from "./useMapTracker";
import { useMapNotes } from "./persist";

const { t } = useI18n();
const { state } = useMapTracker();
const store = useMapNotes();

const currentArea = computed(() => state.value.area);
const currentLabel = computed(
  () => state.value.label ?? state.value.area ?? "",
);

const draft = ref("");
const savedForCurrent = computed(() =>
  currentArea.value ? store.get(currentArea.value) !== undefined : false,
);

// Load the saved note into the editor whenever the player changes area.
watch(
  currentArea,
  (area) => {
    draft.value = area ? (store.get(area)?.note ?? "") : "";
  },
  { immediate: true },
);

function save(): void {
  if (!currentArea.value) return;
  store.set(currentArea.value, currentLabel.value, draft.value);
}

function clearCurrent(): void {
  if (!currentArea.value) return;
  store.remove(currentArea.value);
  draft.value = "";
}

const others = computed(() =>
  store.list.value
    .filter((n) => n.area !== currentArea.value)
    .slice()
    .sort((a, b) => b.updatedAt - a.updatedAt),
);
</script>
