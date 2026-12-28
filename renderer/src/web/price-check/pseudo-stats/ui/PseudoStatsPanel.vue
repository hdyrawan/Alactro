<template>
  <div v-if="hasAny" class="ps-root">
    <div class="ps-head">
      <span class="ps-title">Pseudo stats</span>
    </div>

    <div v-for="group in groups" :key="group.ns" class="ps-group">
      <span class="ps-group-title">{{ group.title }}</span>
      <div v-for="row in group.rows" :key="row.id" class="ps-row">
        <span class="ps-name">{{ row.name }}</span>
        <span
          class="ps-value"
          :class="{ 'ps-value--neg': row.value < 0 }"
          :title="row.isRange ? `${row.min} \u2013 ${row.max}` : undefined"
          >{{ row.display }}</span
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StatCalculated } from "../types";
import { usePseudoStats } from "./usePseudoStats";

const props = defineProps<{
  /** The parsed item's aggregated stats (`item.statsByType`). */
  statsByType: StatCalculated[];
}>();

const { groups, hasAny } = usePseudoStats(() => props.statsByType);
</script>

<style scoped>
.ps-root {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.5rem 0.625rem;
  margin-bottom: 0.5rem;
  border: 1px solid #2f2f33;
  border-radius: 0.375rem;
  background: #16161a;
  color: #d4d4d8;
  font-size: 0.8125rem;
  line-height: 1.2;
}

.ps-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ps-title {
  color: #8b8b92;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-size: 0.6875rem;
}

.ps-group {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.ps-group-title {
  color: #a1a1aa;
  font-size: 0.6875rem;
  font-weight: 600;
}

.ps-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.ps-name {
  color: #c0c0c6;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ps-value {
  flex: none;
  font-weight: 600;
  color: #fafafa;
  font-variant-numeric: tabular-nums;
}

.ps-value--neg {
  color: #f87171;
}
</style>
