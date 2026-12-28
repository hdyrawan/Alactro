<template>
  <div class="block-card" :class="`block-card--${block.kind.toLowerCase()}`">
    <div class="block-card__header">
      <select
        class="block-card__kind"
        :value="block.kind"
        @change="
          emit(
            'update:kind',
            ($event.target as HTMLSelectElement).value as BlockKind,
          )
        "
      >
        <option value="Show">Show</option>
        <option value="Hide">Hide</option>
        <option value="Minimal">Minimal</option>
      </select>
      <span class="block-card__summary">{{ summary }}</span>
      <div class="block-card__tools">
        <button
          type="button"
          class="block-card__btn"
          title="Move up"
          :disabled="index === 0"
          @click="emit('move', -1)"
        >
          ↑
        </button>
        <button
          type="button"
          class="block-card__btn"
          title="Move down"
          :disabled="index === total - 1"
          @click="emit('move', 1)"
        >
          ↓
        </button>
        <button
          type="button"
          class="block-card__btn"
          title="Duplicate block"
          @click="emit('duplicate')"
        >
          ⧉
        </button>
        <button
          type="button"
          class="block-card__btn block-card__btn--danger"
          title="Delete block"
          @click="emit('remove')"
        >
          ×
        </button>
      </div>
    </div>

    <div class="block-card__section">
      <div class="block-card__section-title">Rules</div>
      <div v-if="!ruleLines.length" class="block-card__empty">
        No conditions yet.
      </div>
      <div v-for="row in ruleLines" :key="row.index" class="block-card__rule">
        <input
          class="block-card__rule-input"
          :class="{
            'block-card__rule-input--comment': row.line.type === 'comment',
          }"
          :value="row.text"
          spellcheck="false"
          @change="
            emit('replace-line', {
              lineIndex: row.index,
              text: ($event.target as HTMLInputElement).value,
            })
          "
        />
        <button
          type="button"
          class="block-card__btn block-card__btn--danger"
          title="Remove line"
          @click="emit('remove-line', row.index)"
        >
          ×
        </button>
      </div>
      <div class="block-card__add">
        <button
          type="button"
          class="block-card__btn"
          @click="emit('add-line', CONDITION_STARTER)"
        >
          + Condition
        </button>
        <button
          type="button"
          class="block-card__btn"
          @click="emit('add-line', ACTION_STARTER)"
        >
          + Action
        </button>
      </div>
    </div>

    <div class="block-card__section">
      <div class="block-card__section-title">Style</div>

      <template v-for="kw in COLOR_ACTION_KEYWORDS" :key="kw">
        <color-field
          v-if="colorFor(kw)"
          :label="colorLabels[kw]"
          :model-value="colorFor(kw)!"
          @update:model-value="
            emit('set-color', { keyword: kw, color: $event })
          "
          @remove="emit('remove-color', kw)"
        />
        <button
          v-else
          type="button"
          class="block-card__btn block-card__add-style"
          @click="emit('set-color', { keyword: kw, color: defaultColor })"
        >
          + {{ colorLabels[kw] }}
        </button>
      </template>

      <div class="block-card__fontsize">
        <span class="block-card__fontsize-label">Font size</span>
        <template v-if="fontSize !== null">
          <input
            class="block-card__num"
            type="number"
            min="1"
            max="60"
            :value="fontSize"
            @input="
              emit(
                'set-font-size',
                Number(($event.target as HTMLInputElement).value),
              )
            "
          />
          <button
            type="button"
            class="block-card__btn block-card__btn--danger"
            title="Remove font size"
            @click="emit('clear-font-size')"
          >
            ×
          </button>
        </template>
        <button
          v-else
          type="button"
          class="block-card__btn block-card__add-style"
          @click="emit('set-font-size', 32)"
        >
          + Font size
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import ColorField from "./ColorField.vue";
import { COLOR_ACTION_KEYWORDS, colorOf } from "./filter-model";
import type {
  BlockKind,
  FilterAction,
  FilterBlock,
  FilterColor,
} from "./types";

const props = defineProps<{
  block: FilterBlock;
  index: number;
  total: number;
}>();

const emit = defineEmits<{
  (e: "update:kind", kind: BlockKind): void;
  (e: "remove" | "duplicate" | "clear-font-size"): void;
  (e: "move" | "set-font-size" | "remove-line", value: number): void;
  (e: "remove-color" | "add-line", value: string): void;
  (e: "set-color", payload: { keyword: string; color: FilterColor }): void;
  (e: "replace-line", payload: { lineIndex: number; text: string }): void;
}>();

const defaultColor: FilterColor = { r: 255, g: 255, b: 255, a: 255 };

const CONDITION_STARTER = '    BaseType ""';
const ACTION_STARTER = "    PlayAlertSound 1 300";

const colorLabels: Record<string, string> = {
  SetTextColor: "Text colour",
  SetBorderColor: "Border colour",
  SetBackgroundColor: "Background colour",
};

const RICH_ACTIONS = new Set<string>([...COLOR_ACTION_KEYWORDS, "SetFontSize"]);

function colorFor(keyword: string): FilterColor | undefined {
  return colorOf(props.block, keyword);
}

const fontSize = computed<number | null>(() => {
  const action = props.block.lines.find(
    (l): l is FilterAction =>
      l.type === "action" && l.keyword === "SetFontSize",
  );
  const first = action?.values[0];
  return first && first.kind === "number" ? first.value : null;
});

const ruleLines = computed(() =>
  props.block.lines
    .map((line, index) => ({ line, index, text: lineText(line) }))
    .filter(
      (row) =>
        row.line.type !== "blank" &&
        !(row.line.type === "action" && RICH_ACTIONS.has(row.line.keyword)),
    ),
);

function lineText(line: FilterBlock["lines"][number]): string {
  switch (line.type) {
    case "comment":
    case "blank":
      return line.raw;
    default:
      return line.raw;
  }
}

const summary = computed(() => {
  const conditions = props.block.lines.filter(
    (l) => l.type === "condition",
  ).length;
  const actions = props.block.lines.filter((l) => l.type === "action").length;
  return `${conditions} condition${conditions === 1 ? "" : "s"}, ${actions} action${actions === 1 ? "" : "s"}`;
});
</script>

<style scoped>
.block-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.5rem;
  background: #232323;
  border: 1px solid #2d2d2d;
  border-left: 3px solid #555;
  border-radius: 0.25rem;
}

.block-card--show {
  border-left-color: #3f9b55;
}

.block-card--hide {
  border-left-color: #9b3f3f;
}

.block-card--minimal {
  border-left-color: #6a6a9b;
}

.block-card__header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.block-card__kind {
  padding: 0.125rem 0.375rem;
  color: #e5e5e5;
  background: #161616;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
}

.block-card__summary {
  color: #8a8a8a;
  font-size: 0.75rem;
}

.block-card__tools {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-left: auto;
}

.block-card__section {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.block-card__section-title {
  color: #9a9a9a;
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.block-card__empty {
  color: #777;
  font-size: 0.75rem;
}

.block-card__rule {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.block-card__rule-input {
  flex: 1;
  min-width: 0;
  padding: 0.125rem 0.375rem;
  color: #e5e5e5;
  background: #161616;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  font-family: monospace;
  font-size: 0.75rem;
}

.block-card__rule-input--comment {
  color: #7fa06a;
}

.block-card__add,
.block-card__fontsize {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}

.block-card__fontsize-label {
  min-width: 7.5rem;
  color: #c9c9c9;
}

.block-card__add-style {
  align-self: flex-start;
}

.block-card__num {
  width: 4rem;
  padding: 0.0625rem 0.25rem;
  color: #e5e5e5;
  background: #161616;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
}

.block-card__btn {
  padding: 0.125rem 0.375rem;
  color: #d4d4d4;
  background: #2f2f2f;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  cursor: pointer;
  line-height: 1.2;
}

.block-card__btn:hover:not(:disabled) {
  background: #3a3a3a;
}

.block-card__btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.block-card__btn--danger:hover:not(:disabled) {
  background: #5a1f1f;
  border-color: #7a2a2a;
  color: #f0caca;
}
</style>
