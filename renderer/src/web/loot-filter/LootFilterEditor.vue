<template>
  <div class="loot-filter">
    <div class="loot-filter__intro">
      <div class="loot-filter__title">Loot Filter Editor</div>
      <p class="loot-filter__hint">
        Import a Path of Exile 2 <code>.filter</code>, edit it visually, then
        copy or download the result. Unknown lines are preserved as-is.
      </p>
      <p v-if="!enabled" class="loot-filter__notice">
        This add-on is turned off in Alactro features.
      </p>
    </div>

    <div class="loot-filter__body">
      <div class="loot-filter__col">
        <div class="loot-filter__panel">
          <div class="loot-filter__panel-title">Import</div>
          <textarea
            v-model="importText"
            class="loot-filter__import"
            spellcheck="false"
            placeholder="Paste filter text here, then Load"
          ></textarea>
          <div class="loot-filter__row">
            <button
              type="button"
              class="loot-filter__btn"
              :disabled="!importText.trim()"
              @click="loadFromText"
            >
              Load from text
            </button>
            <label class="loot-filter__btn loot-filter__file">
              Load .filter file
              <input
                type="file"
                accept=".filter,text/plain"
                class="loot-filter__file-input"
                @change="loadFromFile"
              />
            </label>
          </div>
          <div v-if="notice" class="loot-filter__notice">{{ notice }}</div>
        </div>

        <div class="loot-filter__panel">
          <div class="loot-filter__panel-head">
            <div class="loot-filter__panel-title">
              Rules ({{ model.blocks.length }})
            </div>
            <button type="button" class="loot-filter__btn" @click="addNewBlock">
              + Block
            </button>
          </div>

          <div v-if="!model.blocks.length" class="loot-filter__empty">
            No blocks yet. Add one, or import an existing filter above.
          </div>

          <div class="loot-filter__blocks">
            <filter-block-card
              v-for="(block, i) in model.blocks"
              :key="i"
              :block="block"
              :index="i"
              :total="model.blocks.length"
              @update:kind="(kind) => onUpdateKind(i, kind)"
              @remove="onRemoveBlock(i)"
              @duplicate="onDuplicateBlock(i)"
              @move="(dir) => onMoveBlock(i, dir)"
              @set-color="(p) => onSetColor(i, p)"
              @remove-color="(kw) => onRemoveColor(i, kw)"
              @set-font-size="(size) => onSetFontSize(i, size)"
              @clear-font-size="onClearFontSize(i)"
              @replace-line="(p) => onReplaceLine(i, p)"
              @remove-line="(li) => onRemoveLine(i, li)"
              @add-line="(text) => onAddLine(i, text)"
            />
          </div>
        </div>
      </div>

      <div class="loot-filter__col">
        <div class="loot-filter__panel loot-filter__panel--preview">
          <div class="loot-filter__panel-head">
            <div class="loot-filter__panel-title">Preview</div>
            <div class="loot-filter__row">
              <button
                type="button"
                class="loot-filter__btn"
                :disabled="!preview"
                @click="copyToClipboard"
              >
                {{ copyLabel }}
              </button>
              <button
                type="button"
                class="loot-filter__btn"
                :disabled="!preview"
                @click="download"
              >
                Download .filter
              </button>
            </div>
          </div>
          <pre class="loot-filter__preview">{{ preview }}</pre>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import FilterBlockCard from "./FilterBlockCard.vue";
import { useLootFilterDraft } from "./persist";
import {
  addBlock,
  duplicateBlock,
  moveBlock,
  parseBodyLine,
  parseFilter,
  removeActionByKeyword,
  removeBlock,
  removeLine,
  replaceLine,
  serializeFilter,
  setBlockKind,
  setColorAction,
  setFontSize,
  addLine,
} from "./filter-model";
import type { BlockKind, FilterColor, FilterModel } from "./types";
import type { Config } from "@/web/Config";

defineOptions({ name: "Loot Filter" });

// Settings panels receive the live config clone. We read our feature flag
// defensively: the orchestrator adds `features.lootFilter`, so tolerate it
// being absent and default to enabled.
const props = defineProps<{
  config?: Config;
  configWidget?: unknown;
}>();

const enabled = computed(() => {
  const features = props.config?.features as
    Record<string, boolean | undefined> | undefined;
  return features?.lootFilter ?? true;
});

const { draft } = useLootFilterDraft();

const model = ref<FilterModel>(parseFilter(draft.value));
const importText = ref("");
const notice = ref("");
const copyLabel = ref("Copy");

const preview = computed(() => serializeFilter(model.value));

// Persist the working draft whenever the serialised filter changes.
watch(preview, (text) => {
  draft.value = text;
});

function flash(message: string): void {
  notice.value = message;
  window.setTimeout(() => {
    if (notice.value === message) notice.value = "";
  }, 2500);
}

// Upper bound on imported filter size. Real item filters (even the strictest)
// are a few MB at most; this blocks a pathological paste/file from spiking memory
// while leaving legitimate filters well within range.
const MAX_FILTER_CHARS = 5_000_000;

function loadFromText(): void {
  if (importText.value.length > MAX_FILTER_CHARS) {
    flash("That filter is too large to load.");
    return;
  }
  model.value = parseFilter(importText.value);
  flash(`Loaded ${model.value.blocks.length} block(s).`);
}

function loadFromFile(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > MAX_FILTER_CHARS) {
    flash("That file is too large to load.");
    input.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const text = typeof reader.result === "string" ? reader.result : "";
    model.value = parseFilter(text);
    importText.value = text;
    flash(`Loaded "${file.name}" (${model.value.blocks.length} block(s)).`);
  };
  reader.onerror = () => flash("Could not read that file.");
  reader.readAsText(file);
  input.value = "";
}

function addNewBlock(): void {
  model.value = addBlock(model.value, "Show");
}

function onUpdateKind(index: number, kind: BlockKind): void {
  model.value = setBlockKind(model.value, index, kind);
}

function onRemoveBlock(index: number): void {
  model.value = removeBlock(model.value, index);
}

function onDuplicateBlock(index: number): void {
  model.value = duplicateBlock(model.value, index);
}

function onMoveBlock(index: number, dir: number): void {
  model.value = moveBlock(model.value, index, index + dir);
}

function onSetColor(
  index: number,
  payload: { keyword: string; color: FilterColor },
): void {
  model.value = setColorAction(
    model.value,
    index,
    payload.keyword,
    payload.color,
  );
}

function onRemoveColor(index: number, keyword: string): void {
  model.value = removeActionByKeyword(model.value, index, keyword);
}

function onSetFontSize(index: number, size: number): void {
  model.value = setFontSize(model.value, index, size);
}

function onClearFontSize(index: number): void {
  model.value = removeActionByKeyword(model.value, index, "SetFontSize");
}

function onReplaceLine(
  index: number,
  payload: { lineIndex: number; text: string },
): void {
  model.value = replaceLine(
    model.value,
    index,
    payload.lineIndex,
    parseBodyLine(payload.text),
  );
}

function onRemoveLine(index: number, lineIndex: number): void {
  model.value = removeLine(model.value, index, lineIndex);
}

function onAddLine(index: number, text: string): void {
  model.value = addLine(model.value, index, parseBodyLine(text));
}

async function copyToClipboard(): Promise<void> {
  try {
    await navigator.clipboard?.writeText(preview.value);
    copyLabel.value = "Copied";
  } catch {
    copyLabel.value = "Clipboard blocked";
  }
  window.setTimeout(() => (copyLabel.value = "Copy"), 1500);
}

function download(): void {
  const blob = new Blob([preview.value], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "alactro.filter";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
</script>

<style scoped>
.loot-filter {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  color: #d4d4d4;
  font-size: 0.8125rem;
}

.loot-filter__title {
  color: #e5e5e5;
  font-size: 1rem;
}

.loot-filter__hint {
  color: #8a8a8a;
  font-size: 0.75rem;
}

.loot-filter__hint code {
  color: #c9c9c9;
}

.loot-filter__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 0.75rem;
  align-items: start;
}

.loot-filter__col {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
}

.loot-filter__panel {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.5rem;
  background: #1b1b1b;
  border: 1px solid #2d2d2d;
  border-radius: 0.25rem;
}

.loot-filter__panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.loot-filter__panel-title {
  color: #e5e5e5;
  font-weight: 600;
}

.loot-filter__import {
  width: 100%;
  height: 5rem;
  resize: vertical;
  padding: 0.375rem;
  color: #e5e5e5;
  background: #161616;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  font-family: monospace;
  font-size: 0.75rem;
}

.loot-filter__row {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  flex-wrap: wrap;
}

.loot-filter__blocks {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  max-height: 24rem;
  overflow-y: auto;
}

.loot-filter__empty {
  padding: 0.5rem 0;
  color: #777;
  font-size: 0.75rem;
}

.loot-filter__notice {
  color: #7fa06a;
  font-size: 0.75rem;
}

.loot-filter__file {
  position: relative;
  overflow: hidden;
  cursor: pointer;
}

.loot-filter__file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.loot-filter__preview {
  margin: 0;
  padding: 0.5rem;
  max-height: 30rem;
  overflow: auto;
  color: #cfcfcf;
  background: #0f0f0f;
  border: 1px solid #2d2d2d;
  border-radius: 0.25rem;
  font-family: monospace;
  font-size: 0.75rem;
  white-space: pre;
}

.loot-filter__btn {
  padding: 0.125rem 0.5rem;
  color: #d4d4d4;
  background: #2f2f2f;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  cursor: pointer;
}

.loot-filter__btn:hover:not(:disabled) {
  background: #3a3a3a;
}

.loot-filter__btn:disabled {
  opacity: 0.4;
  cursor: default;
}
</style>
