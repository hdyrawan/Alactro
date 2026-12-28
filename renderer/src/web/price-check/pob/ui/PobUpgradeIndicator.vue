<template>
  <div v-if="shown" class="pu-root" :class="`pu-root--${verdict!.verdict}`">
    <div class="pu-line">
      <span class="pu-badge" :class="`pu-badge--${verdict!.verdict}`">{{
        badge
      }}</span>
      <span class="pu-slot">vs equipped {{ verdict!.slot }}</span>
    </div>

    <div v-if="topDeltas.length" class="pu-deltas">
      <span v-for="d in topDeltas" :key="d.stat" class="pu-delta">
        <span class="pu-delta-name">{{ d.stat }}</span>
        <span
          class="pu-delta-val"
          :class="d.delta >= 0 ? 'pu-delta-val--pos' : 'pu-delta-val--neg'"
          >{{ formatDelta(d.delta) }}</span
        >
      </span>
    </div>

    <span v-if="asymmetry" class="pu-asym">{{ asymmetry }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ParsedItem } from "@/parser";
import type { PobBuildData, StatDelta, Verdict } from "../types";
import { bestVerdictForItem } from "../pob-model";

const props = defineProps<{
  /** The currently checked item. */
  item: ParsedItem;
  /** The imported build, as stored by `usePobBuild()`; `null` when none. */
  build: PobBuildData | null;
}>();

const BADGES: Partial<Record<Verdict, string>> = {
  upgrade: "Upgrade",
  sidegrade: "Sidegrade",
  downgrade: "Downgrade",
};

const verdict = computed(() => bestVerdictForItem(props.item, props.build));

const shown = computed(
  () => verdict.value !== null && verdict.value.verdict in BADGES,
);

const badge = computed(() =>
  verdict.value ? (BADGES[verdict.value.verdict] ?? "") : "",
);

const topDeltas = computed<StatDelta[]>(() => {
  if (!verdict.value) return [];
  return [...verdict.value.deltas]
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
    .slice(0, 4);
});

const asymmetry = computed(() => {
  const v = verdict.value;
  if (!v) return "";
  const parts: string[] = [];
  if (v.checkedOnly > 0) parts.push(`+${v.checkedOnly} not on equipped`);
  if (v.equippedOnly > 0) parts.push(`${v.equippedOnly} only on equipped`);
  return parts.join(", ");
});

function formatDelta(delta: number): string {
  const rounded = Math.round(delta * 100) / 100;
  return rounded >= 0 ? `+${rounded}` : `${rounded}`;
}
</script>

<style scoped>
.pu-root {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.375rem 0.5rem;
  margin-bottom: 0.5rem;
  border: 1px solid #2f2f33;
  border-left-width: 3px;
  border-radius: 0.375rem;
  background: #16161a;
  color: #d4d4d8;
  font-size: 0.75rem;
  line-height: 1.2;
}

.pu-root--upgrade {
  border-left-color: #4ade80;
}

.pu-root--downgrade {
  border-left-color: #f87171;
}

.pu-root--sidegrade {
  border-left-color: #fbbf24;
}

.pu-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.pu-badge {
  flex: none;
  padding: 0.0625rem 0.375rem;
  border-radius: 0.25rem;
  font-weight: 600;
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #0f0f12;
}

.pu-badge--upgrade {
  background: #4ade80;
}

.pu-badge--downgrade {
  background: #f87171;
}

.pu-badge--sidegrade {
  background: #fbbf24;
}

.pu-slot {
  color: #8b8b92;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pu-deltas {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.625rem;
}

.pu-delta {
  display: inline-flex;
  align-items: baseline;
  gap: 0.25rem;
}

.pu-delta-name {
  color: #c0c0c6;
}

.pu-delta-val {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.pu-delta-val--pos {
  color: #4ade80;
}

.pu-delta-val--neg {
  color: #f87171;
}

.pu-asym {
  color: #71717a;
  font-size: 0.6875rem;
}
</style>
