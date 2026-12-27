<template>
  <div v-if="est.sampleSize > 0" class="sv-root">
    <div class="sv-head">
      <span class="sv-label">Suggested value</span>
      <span class="sv-chip" :class="`sv-chip--${est.confidence}`">
        {{ est.confidence }}
      </span>
    </div>

    <div class="sv-main">
      <span class="sv-price">{{ fmt(est.suggested) }}</span>
      <span v-if="currency" class="sv-currency">{{ currency }}</span>
    </div>

    <div class="sv-meta">
      <span class="sv-range">{{ fmt(est.low) }} – {{ fmt(est.high) }}</span>
      <span class="sv-count">{{ est.used }} of {{ est.sampleSize }} listings</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { estimateSuggestedPrice } from "./estimate";

const props = defineProps<{
  listingPrices: number[];
  currency?: string;
}>();

const est = computed(() => estimateSuggestedPrice(props.listingPrices));

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "0";
  // Compact, trade-friendly: up to 2 decimals, no trailing zeros.
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
</script>

<style scoped>
.sv-root {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem 0.625rem;
  border: 1px solid #2f2f33;
  border-radius: 0.375rem;
  background: #16161a;
  color: #d4d4d8;
  font-size: 0.8125rem;
  line-height: 1.2;
}

.sv-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sv-label {
  color: #8b8b92;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-size: 0.6875rem;
}

.sv-chip {
  text-transform: capitalize;
  font-size: 0.6875rem;
  font-weight: 600;
  padding: 0.0625rem 0.375rem;
  border-radius: 999px;
  border: 1px solid transparent;
}

.sv-chip--high {
  color: #4ade80;
  background: rgba(74, 222, 128, 0.12);
  border-color: rgba(74, 222, 128, 0.4);
}

.sv-chip--medium {
  color: #facc15;
  background: rgba(250, 204, 21, 0.12);
  border-color: rgba(250, 204, 21, 0.4);
}

.sv-chip--low {
  color: #f87171;
  background: rgba(248, 113, 113, 0.12);
  border-color: rgba(248, 113, 113, 0.4);
}

.sv-main {
  display: flex;
  align-items: baseline;
  gap: 0.3125rem;
}

.sv-price {
  font-size: 1.125rem;
  font-weight: 700;
  color: #fafafa;
}

.sv-currency {
  color: #a1a1aa;
  font-size: 0.8125rem;
}

.sv-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #8b8b92;
  font-size: 0.75rem;
}

.sv-range {
  color: #c0c0c6;
}
</style>
