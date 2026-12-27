<template>
  <div class="regex-gen">
    <div class="rg-row">
      <label class="rg-label" for="rg-terms">Terms (one per line)</label>
      <textarea
        id="rg-terms"
        v-model="rawTerms"
        class="rg-textarea"
        rows="5"
        spellcheck="false"
        placeholder="xalted&#10;ivine&#10;Tier 15"
      ></textarea>
    </div>

    <div class="rg-controls">
      <label class="rg-check">
        <input type="checkbox" v-model="escape" />
        Escape literally
      </label>
      <label class="rg-len">
        Max
        <input
          type="number"
          v-model.number="maxLength"
          class="rg-num"
          min="1"
        />
      </label>
      <select
        class="rg-select"
        :value="''"
        @change="loadSnippet(($event.target as HTMLSelectElement).value)"
      >
        <option value="" disabled>Load snippet…</option>
        <optgroup
          v-for="group in groupedSnippets"
          :key="group.category"
          :label="group.category"
        >
          <option
            v-for="(snip, i) in group.items"
            :key="group.category + i"
            :value="snip.pattern"
          >
            {{ snip.label }}
          </option>
        </optgroup>
      </select>
    </div>

    <div class="rg-output">
      <code class="rg-code" :class="{ 'rg-empty': !result.regex }">{{
        result.regex || "(empty)"
      }}</code>
      <button
        class="rg-copy"
        type="button"
        :disabled="!result.regex"
        @click="copy"
      >
        {{ copied ? "Copied" : "Copy" }}
      </button>
    </div>

    <div class="rg-meta">
      <span :class="{ 'rg-over': result.overLimit }">
        {{ result.length }}/{{ maxLength }}
      </span>
    </div>

    <p v-if="result.overLimit" class="rg-warn">
      Over limit. Omitted: {{ result.omitted.join(", ") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import { buildOrRegex } from "./generator";
import snippetsData from "./snippets.json";

interface Snippet {
  category: string;
  label: string;
  pattern: string;
  note?: string;
}

const snippets = snippetsData as Snippet[];

const rawTerms = ref("");
const escape = ref(false);
const maxLength = ref(50);
const copied = ref(false);

const terms = computed(() =>
  rawTerms.value
    .split(/[\r\n]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0),
);

const result = computed(() =>
  buildOrRegex(terms.value, {
    maxLength: maxLength.value > 0 ? maxLength.value : 1,
    escape: escape.value,
  }),
);

const groupedSnippets = computed(() => {
  const groups: { category: string; items: Snippet[] }[] = [];
  for (const snip of snippets) {
    let group = groups.find((g) => g.category === snip.category);
    if (!group) {
      group = { category: snip.category, items: [] };
      groups.push(group);
    }
    group.items.push(snip);
  }
  return groups;
});

function loadSnippet(pattern: string): void {
  if (!pattern) return;
  const existing = rawTerms.value.trim();
  rawTerms.value = existing ? existing + "\n" + pattern : pattern;
}

function copy(): void {
  const text = result.value.regex;
  if (!text) return;
  void navigator.clipboard?.writeText(text);
  copied.value = true;
  window.setTimeout(() => {
    copied.value = false;
  }, 1200);
}
</script>

<style scoped>
.regex-gen {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.5rem;
  background: #16181d;
  color: #d8dadf;
  font-size: 0.8rem;
  border-radius: 0.375rem;
  max-width: 24rem;
}
.rg-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.rg-label {
  color: #8b8f97;
  font-size: 0.72rem;
}
.rg-textarea {
  width: 100%;
  resize: vertical;
  background: #0f1115;
  color: #e6e8ec;
  border: 1px solid #2a2e37;
  border-radius: 0.25rem;
  padding: 0.35rem;
  font-family: monospace;
}
.rg-controls {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.rg-check,
.rg-len {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: #a7abb3;
}
.rg-num {
  width: 3.5rem;
  background: #0f1115;
  color: #e6e8ec;
  border: 1px solid #2a2e37;
  border-radius: 0.25rem;
  padding: 0.15rem 0.3rem;
}
.rg-select {
  margin-left: auto;
  background: #0f1115;
  color: #e6e8ec;
  border: 1px solid #2a2e37;
  border-radius: 0.25rem;
  padding: 0.2rem;
}
.rg-output {
  display: flex;
  align-items: stretch;
  gap: 0.35rem;
}
.rg-code {
  flex: 1;
  background: #0f1115;
  border: 1px solid #2a2e37;
  border-radius: 0.25rem;
  padding: 0.35rem 0.4rem;
  font-family: monospace;
  word-break: break-all;
  white-space: pre-wrap;
}
.rg-empty {
  color: #6b6f78;
}
.rg-copy {
  background: #2d6cdf;
  color: #fff;
  border: none;
  border-radius: 0.25rem;
  padding: 0 0.7rem;
  cursor: pointer;
  font-size: 0.75rem;
}
.rg-copy:disabled {
  background: #2a2e37;
  color: #6b6f78;
  cursor: default;
}
.rg-meta {
  font-size: 0.72rem;
  color: #8b8f97;
}
.rg-over {
  color: #f0a020;
  font-weight: 600;
}
.rg-warn {
  margin: 0;
  color: #f0a020;
  font-size: 0.72rem;
}
</style>
