<template>
  <div class="mh-widget">
    <div class="mh-title">Merchant Tab Pricing Helper</div>

    <div class="mh-row">
      <label class="mh-label" for="mh-price">Your price</label>
      <input
        id="mh-price"
        v-model.number="yourPrice"
        type="number"
        min="0"
        step="any"
        class="mh-input"
        placeholder="0"
      />
    </div>

    <div v-if="estimate.sampleSize > 0" class="mh-stats">
      <div class="mh-stat">
        <span class="mh-stat-label">Floor (p25)</span>
        <span class="mh-stat-value">{{ fmt(estimate.floor) }}</span>
      </div>
      <div class="mh-stat">
        <span class="mh-stat-label">Median</span>
        <span class="mh-stat-value">{{ fmt(estimate.median) }}</span>
      </div>
      <div class="mh-stat">
        <span class="mh-stat-label">Sample</span>
        <span class="mh-stat-value">{{ estimate.sampleSize }}</span>
      </div>
    </div>
    <div v-else class="mh-empty">No usable listing prices.</div>

    <div
      v-if="showWarning"
      class="mh-warning"
      role="alert"
    >
      <span class="mh-warning-icon">&#9888;</span>
      <span>
        Undercut: your price is {{ pct(undercut.ratio) }} of the floor
        (below {{ pct(threshold) }}). Suggested safe price:
        <strong>{{ fmt(undercut.suggested) }}</strong>.
      </span>
    </div>
    <div
      v-else-if="estimate.sampleSize > 0 && hasPrice"
      class="mh-ok"
    >
      Price OK — {{ pct(undercut.ratio) }} of the floor.
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import {
  estimateFloorPrice,
  undercutWarning,
  type FloorEstimate,
} from "./calc";

const props = withDefaults(
  defineProps<{
    listingPrices: number[];
    threshold?: number;
  }>(),
  { threshold: 0.75 },
);

const yourPrice = ref<number | null>(null);

const estimate = computed<FloorEstimate>(() =>
  estimateFloorPrice(props.listingPrices ?? []),
);

const hasPrice = computed(
  () => typeof yourPrice.value === "number" && Number.isFinite(yourPrice.value),
);

const undercut = computed(() =>
  undercutWarning(
    hasPrice.value ? (yourPrice.value as number) : 0,
    estimate.value,
    props.threshold,
  ),
);

const showWarning = computed(
  () => hasPrice.value && estimate.value.sampleSize > 0 && undercut.value.belowThreshold,
);

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

function pct(n: number): string {
  if (!Number.isFinite(n)) return "0%";
  return `${Math.round(n * 100)}%`;
}
</script>

<style scoped>
.mh-widget {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  background: #1c1f26;
  border: 1px solid #333842;
  border-radius: 6px;
  color: #d7dae0;
  font-family: system-ui, sans-serif;
  font-size: 0.85rem;
  min-width: 220px;
}

.mh-title {
  font-weight: 600;
  color: #e7c38a;
  letter-spacing: 0.01em;
}

.mh-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.mh-label {
  color: #9aa0ab;
  white-space: nowrap;
}

.mh-input {
  flex: 1;
  min-width: 0;
  padding: 0.3rem 0.45rem;
  background: #12141a;
  border: 1px solid #333842;
  border-radius: 4px;
  color: #f0f2f5;
  font: inherit;
}

.mh-input:focus {
  outline: none;
  border-color: #6b7686;
}

.mh-stats {
  display: flex;
  gap: 0.75rem;
}

.mh-stat {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.mh-stat-label {
  color: #7d8491;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.mh-stat-value {
  color: #f0f2f5;
  font-weight: 600;
}

.mh-empty {
  color: #7d8491;
  font-style: italic;
}

.mh-warning {
  display: flex;
  align-items: flex-start;
  gap: 0.4rem;
  padding: 0.45rem 0.55rem;
  background: #3a1416;
  border: 1px solid #7f1d22;
  border-radius: 4px;
  color: #ff8a8a;
  line-height: 1.3;
}

.mh-warning-icon {
  flex: none;
  color: #ff5a5a;
}

.mh-ok {
  color: #7fd19a;
  font-size: 0.78rem;
}
</style>
