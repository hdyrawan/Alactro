<template>
  <div class="max-w-md p-2">
    <input
      class="mb-2 w-48 rounded bg-gray-900 px-1"
      :placeholder="t('widget.title')"
      v-model="title"
    />
    <dnd-container
      tag="div"
      class="flex flex-col gap-y-2"
      v-model="entries"
      item-key="id"
      handle="[data-qa=drag-handle]"
      :animation="200"
      :force-fallback="true"
    >
      <template #item="{ element: entry }">
        <div
          class="grid gap-0.5"
          style="grid-template-columns: auto 1fr auto auto"
        >
          <button
            class="h-6 w-6 cursor-move rounded-l bg-gray-700 leading-none"
            data-qa="drag-handle"
          >
            <i class="fas fa-grip-vertical text-gray-400" />
          </button>
          <input
            v-model="entry.text"
            :placeholder="t('stash_search.search_text')"
            class="col-span-2 px-1 leading-6"
            :class="entry.text.length > 250 ? 'bg-red-800' : 'bg-gray-900'"
          />
          <button
            class="h-6 w-6 rounded-r bg-gray-700 leading-none"
            @click="removeEntry(entry.id)"
          >
            <i class="fas fa-times text-gray-400" />
          </button>
          <input
            v-model="entry.name"
            :placeholder="t('stash_search.friendly_name')"
            class="col-start-2 rounded bg-gray-900 px-1 leading-6"
          />
          <hotkey-input v-model="entry.hotkey" />
        </div>
      </template>
    </dnd-container>
    <button class="btn mt-2" style="min-width: 6rem" @click="addEntry">
      {{ t("Add") }}
    </button>
    <regex-gen v-if="regexGenEnabled" class="mt-3 border-t border-gray-700 pt-3" />
  </div>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue";
import { useI18n } from "vue-i18n";
import DndContainer from "vuedraggable";
import HotkeyInput from "../settings/HotkeyInput.vue";
import { configProp, configModelValue } from "../settings/utils.js";
import type { StashSearchWidget } from "./widget.js";
import { AppConfig } from "@/web/Config";
import RegexGen from "./regex-gen/RegexGen.vue";

export default defineComponent({
  name: "stash_search.name",
  components: { DndContainer, HotkeyInput, RegexGen },
  props: configProp<StashSearchWidget>(),
  setup(props) {
    const { t } = useI18n();

    return {
      t,
      regexGenEnabled: computed(() => AppConfig().features.regexGen),
      title: configModelValue(() => props.configWidget, "wmTitle"),
      entries: configModelValue(() => props.configWidget, "entries"),
      removeEntry(id: number) {
        props.configWidget.entries = props.configWidget.entries.filter(
          (_) => _.id !== id,
        );
      },
      addEntry() {
        props.configWidget.entries.push({
          id: Math.max(0, ...props.configWidget.entries.map((_) => _.id)) + 1,
          text: "",
          name: "",
          hotkey: null,
        });
      },
    };
  },
});
</script>
