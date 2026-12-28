<template>
  <div class="currency-calc">
    <label class="currency-calc__label" for="currency-calc-input">
      Currency calc
    </label>
    <input
      id="currency-calc-input"
      v-model="expr"
      class="currency-calc__input"
      type="text"
      maxlength="256"
      spellcheck="false"
      autocomplete="off"
      placeholder="e.g. 3 div + 20ex - 250 c"
    />

    <div class="currency-calc__result">
      <span class="currency-calc__total">
        {{ formattedTotal }}
        <span class="currency-calc__unit">{{ result.baseCurrency }}</span>
      </span>
      <span v-if="formattedDivine" class="currency-calc__divine">
        ≈ {{ formattedDivine }} div
      </span>
    </div>

    <div v-if="result.errors.length" class="currency-calc__hint">
      {{ result.errors[0]
      }}<span v-if="result.errors.length > 1">
        (+{{ result.errors.length - 1 }} more)</span
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { parseCurrencyExpression, type CalcResult } from "./calc";

const props = defineProps<{
  rates: Record<string, number>;
  baseCurrency?: string;
}>();

const expr = ref("");

const result = computed<CalcResult>(() =>
  parseCurrencyExpression(expr.value, props.rates, props.baseCurrency),
);

function fmt(n: number): string {
  return n.toLocaleString(undefined, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
}

const formattedTotal = computed(() => fmt(result.value.total));

const formattedDivine = computed(() =>
  result.value.inDivine === undefined ? "" : fmt(result.value.inDivine),
);
</script>

<style scoped>
.currency-calc {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.5rem 0.625rem;
  border-radius: 0.375rem;
  border: 1px solid #2a2a2e;
  background: #1a1a1d;
  color: #e5e5e5;
  font-size: 0.75rem;
  line-height: 1.2;
  min-width: 11rem;
}

.currency-calc__label {
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  color: #9ca3af;
  font-size: 0.6875rem;
}

.currency-calc__input {
  width: 100%;
  box-sizing: border-box;
  padding: 0.3125rem 0.4375rem;
  border-radius: 0.25rem;
  border: 1px solid #343438;
  background: #121214;
  color: #f3f4f6;
  font-size: 0.75rem;
  font-family: inherit;
  outline: none;
}

.currency-calc__input:focus {
  border-color: #6366f1;
}

.currency-calc__result {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.currency-calc__total {
  font-size: 0.9375rem;
  font-weight: 700;
  color: #fbbf24;
}

.currency-calc__unit {
  font-size: 0.6875rem;
  font-weight: 500;
  color: #9ca3af;
  margin-left: 0.1875rem;
}

.currency-calc__divine {
  color: #c4b5fd;
  font-size: 0.6875rem;
  white-space: nowrap;
}

.currency-calc__hint {
  color: #f87171;
  font-size: 0.6875rem;
}
</style>
