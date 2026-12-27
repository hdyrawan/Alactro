<template>
  <div
    v-if="level !== 'safe'"
    class="waystone-risk"
    :class="level === 'danger' ? 'is-danger' : 'is-caution'"
  >
    <div class="waystone-risk__head">
      <span class="waystone-risk__dot" />
      <span class="waystone-risk__title">
        {{ level === "danger" ? "Dangerous Waystone" : "Risky Waystone" }}
      </span>
      <span class="waystone-risk__count">{{ hits.length }}</span>
    </div>
    <ul class="waystone-risk__list">
      <li
        v-for="hit in hits"
        :key="hit.id"
        class="waystone-risk__item"
        :class="hit.severity === 'high' ? 'sev-high' : 'sev-medium'"
      >
        <span class="waystone-risk__label">{{ hit.label }}</span>
        <span class="waystone-risk__line">{{ hit.line }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import {
  waystoneRiskLevel,
  type RiskHit,
  type WaystoneRiskLevel,
} from "./parser";

const props = defineProps<{ hits: RiskHit[] }>();

const level = computed<WaystoneRiskLevel>(() => waystoneRiskLevel(props.hits));
</script>

<style scoped>
.waystone-risk {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem 0.625rem;
  border-radius: 0.375rem;
  border: 1px solid transparent;
  background: #1a1a1d;
  color: #e5e5e5;
  font-size: 0.75rem;
  line-height: 1.2;
}

.waystone-risk.is-danger {
  border-color: #7f1d1d;
  background: #2a1113;
}

.waystone-risk.is-caution {
  border-color: #854d0e;
  background: #241d0f;
}

.waystone-risk__head {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.02em;
}

.waystone-risk__dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  background: currentColor;
}

.is-danger .waystone-risk__head {
  color: #f87171;
}

.is-caution .waystone-risk__head {
  color: #facc15;
}

.waystone-risk__count {
  margin-left: auto;
  padding: 0 0.375rem;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.08);
  color: #e5e5e5;
  font-size: 0.6875rem;
}

.waystone-risk__list {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.waystone-risk__item {
  display: flex;
  flex-direction: column;
  padding-left: 0.5rem;
  border-left: 2px solid transparent;
}

.waystone-risk__item.sev-high {
  border-left-color: #ef4444;
}

.waystone-risk__item.sev-medium {
  border-left-color: #eab308;
}

.waystone-risk__label {
  font-weight: 600;
  color: #f5f5f5;
}

.sev-high .waystone-risk__label {
  color: #fca5a5;
}

.sev-medium .waystone-risk__label {
  color: #fde047;
}

.waystone-risk__line {
  color: #a3a3a3;
  font-size: 0.6875rem;
}
</style>
