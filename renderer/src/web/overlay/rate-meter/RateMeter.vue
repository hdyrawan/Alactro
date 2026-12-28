<template>
  <div class="rate-meter" :class="`is-${meter.state}`">
    <div class="rate-meter__head">
      <span class="rate-meter__dot" />
      <span class="rate-meter__title">{{ t("Trade budget") }}</span>
      <span class="rate-meter__status">{{ statusLabel }}</span>
    </div>

    <div class="rate-meter__body">
      <div class="rate-meter__bar">
        <div class="rate-meter__fill" :style="{ width: fillPct + '%' }" />
      </div>
      <div class="rate-meter__figures">
        <span class="rate-meter__remaining">
          {{ meter.remaining }}<template v-if="worst"
            >/{{ worst.max }}</template
          >
        </span>
        <span v-if="worst" class="rate-meter__window">
          {{ worst.group.toLowerCase() }} · {{ worst.window }}s
        </span>
      </div>
    </div>

    <p v-if="meter.state === 'blocked'" class="rate-meter__reset">
      {{ t("Free in {0}s", [String(meter.resetInSec)]) }}
    </p>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, onUnmounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { RATE_LIMIT_RULES } from "@/web/price-check/trade/common";
import { computeRateMeter, toWindowSnapshots } from "./rate-meter";
import type { LimiterGroup } from "./types";

export default defineComponent({
  setup() {
    const { t } = useI18n();

    // A 1s tick drives the reset countdown between limiter state changes.
    const now = ref(Date.now());
    const ticker = window.setInterval(() => {
      now.value = Date.now();
    }, 1000);
    onUnmounted(() => window.clearInterval(ticker));

    // Read-only view of the live limiter sets the trade client already owns.
    const groups = computed<LimiterGroup[]>(() => [
      { group: "SEARCH", limiters: RATE_LIMIT_RULES.SEARCH },
      { group: "EXCHANGE", limiters: RATE_LIMIT_RULES.EXCHANGE },
      { group: "FETCH", limiters: RATE_LIMIT_RULES.FETCH },
    ]);

    const meter = computed(() =>
      computeRateMeter(toWindowSnapshots(groups.value, now.value), now.value),
    );

    const worst = computed(() => meter.value.worstWindow);

    const fillPct = computed(() => {
      const w = worst.value;
      if (!w || w.max <= 0) return 0;
      return Math.round((w.remaining / w.max) * 100);
    });

    const statusLabel = computed(() => {
      switch (meter.value.state) {
        case "blocked":
          return t("blocked");
        case "low":
          return t("low");
        default:
          return t("ready");
      }
    });

    return { t, meter, worst, fillPct, statusLabel };
  },
});
</script>

<style scoped>
.rate-meter {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.5rem 0.625rem;
  border-radius: 0.375rem;
  border: 1px solid transparent;
  background: #1a1a1d;
  color: #e5e5e5;
  font-size: 0.75rem;
  line-height: 1.2;
}

.rate-meter.is-low {
  border-color: #854d0e;
  background: #241d0f;
}

.rate-meter.is-blocked {
  border-color: #7f1d1d;
  background: #2a1113;
}

.rate-meter__head {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.rate-meter__dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  background: #4ade80;
}

.is-low .rate-meter__dot {
  background: #facc15;
}

.is-blocked .rate-meter__dot {
  background: #f87171;
}

.rate-meter__title {
  color: #d4d4d4;
}

.rate-meter__status {
  margin-left: auto;
  padding: 0 0.375rem;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 0.6875rem;
  text-transform: uppercase;
  color: #86efac;
}

.is-low .rate-meter__status {
  color: #fde047;
}

.is-blocked .rate-meter__status {
  color: #fca5a5;
}

.rate-meter__body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.rate-meter__bar {
  height: 0.375rem;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.rate-meter__fill {
  height: 100%;
  border-radius: inherit;
  background: #4ade80;
  transition: width 0.3s ease;
}

.is-low .rate-meter__fill {
  background: #facc15;
}

.is-blocked .rate-meter__fill {
  background: #f87171;
}

.rate-meter__figures {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.rate-meter__remaining {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: #f5f5f5;
}

.rate-meter__window {
  color: #a3a3a3;
  font-size: 0.6875rem;
}

.rate-meter__reset {
  margin: 0;
  color: #fca5a5;
  font-size: 0.6875rem;
  font-variant-numeric: tabular-nums;
}
</style>
