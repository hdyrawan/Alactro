<template>
  <div class="pob-root">
    <div class="pob-head">
      <span class="pob-title">Path of Building upgrade check</span>
      <span v-if="summary" class="pob-summary">{{ summary }}</span>
    </div>

    <p class="pob-hint">
      Paste a Path of Building 2 export code. The equipped gear is decoded
      locally and used to flag likely upgrades during a price check. Read-only;
      nothing is uploaded.
    </p>

    <textarea
      v-model="code"
      class="pob-input"
      rows="4"
      spellcheck="false"
      placeholder="Paste PoB2 export code here"
    />

    <div class="pob-actions">
      <button class="btn" :disabled="busy || !code.trim()" @click="doImport">
        {{ busy ? "Importing…" : "Import" }}
      </button>
      <button class="btn" :disabled="busy || !hasBuild" @click="doClear">
        Clear
      </button>
    </div>

    <p v-if="error" class="pob-error">{{ error }}</p>
    <p v-else-if="status" class="pob-ok">{{ status }}</p>

    <p class="pob-note">
      Verdicts are a conservative like-for-like heuristic over the stats both
      items expose, not a DPS or EHP calculation.
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { decodePobCode, PobDecodeError } from "../pob-decode";
import { parsePobXml, serializePobBuild, slotKindOfName } from "../pob-model";
import { usePobBuild } from "../persist";

defineOptions({ name: "Path of Building" });

const { build, setBuild, clear } = usePobBuild();

const code = ref("");
const busy = ref(false);
const error = ref("");
const status = ref("");

const hasBuild = computed(() => build.value !== null);

const summary = computed(() => {
  const data = build.value;
  if (!data) return "";
  return `${data.slots.length} items stored`;
});

async function doImport(): Promise<void> {
  error.value = "";
  status.value = "";
  busy.value = true;
  try {
    const xml = await decodePobCode(code.value);
    const parsed = parsePobXml(xml);
    if (parsed.slots.size === 0) {
      error.value = "No equipped items found in that code.";
      return;
    }
    const data = serializePobBuild(parsed);
    setBuild(data);
    const comparable = new Set(
      data.slots
        .map((item) => slotKindOfName(item.slot))
        .filter((kind) => kind !== "other"),
    );
    status.value = `Imported ${data.slots.length} items across ${comparable.size} comparable slots.`;
    code.value = "";
  } catch (err) {
    error.value =
      err instanceof PobDecodeError
        ? `Could not read that code: ${err.message}.`
        : "Could not import that build.";
  } finally {
    busy.value = false;
  }
}

function doClear(): void {
  clear();
  status.value = "Imported build cleared.";
  error.value = "";
}
</script>

<style scoped>
.pob-root {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.625rem;
  border: 1px solid #2f2f33;
  border-radius: 0.375rem;
  background: #16161a;
  color: #d4d4d8;
  font-size: 0.8125rem;
  line-height: 1.3;
}

.pob-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.pob-title {
  color: #e4e4e7;
  font-weight: 600;
}

.pob-summary {
  flex: none;
  color: #8b8b92;
  font-size: 0.6875rem;
}

.pob-hint,
.pob-note {
  margin: 0;
  color: #8b8b92;
  font-size: 0.6875rem;
}

.pob-input {
  width: 100%;
  resize: vertical;
  padding: 0.375rem 0.5rem;
  border: 1px solid #2f2f33;
  border-radius: 0.25rem;
  background: #0f0f12;
  color: #d4d4d8;
  font-family: inherit;
  font-size: 0.75rem;
  word-break: break-all;
}

.pob-actions {
  display: flex;
  gap: 0.5rem;
}

.pob-error {
  margin: 0;
  color: #f87171;
  font-size: 0.6875rem;
}

.pob-ok {
  margin: 0;
  color: #4ade80;
  font-size: 0.6875rem;
}
</style>
