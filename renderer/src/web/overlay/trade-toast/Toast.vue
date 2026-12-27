<template>
  <!--
    The toast body is click-through so it never steals clicks from the game.
    Only the single action button opts back into pointer events, and one click
    triggers exactly one server-side action (no chained automation).
  -->
  <div class="trade-toast" role="status">
    <div class="trade-toast__body">
      <div class="trade-toast__row">
        <span class="trade-toast__player" :title="whisper.player">{{
          whisper.player
        }}</span>
        <span v-if="whisper.league" class="trade-toast__league">{{
          whisper.league
        }}</span>
      </div>
      <div class="trade-toast__item" :title="whisper.item">
        {{ whisper.item }}
      </div>
      <div v-if="whisper.price" class="trade-toast__price">
        {{ formattedPrice }}
      </div>
    </div>

    <button
      type="button"
      class="trade-toast__action"
      @click="onAction"
    >
      {{ actionLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { TradeWhisper } from "@ipc/types";

const props = withDefaults(
  defineProps<{
    whisper: TradeWhisper;
    /** The single action this toast performs, emitted on click. */
    action?: string;
    /** Optional visible button label (defaults to the action name). */
    actionLabel?: string;
  }>(),
  {
    action: "invite",
    actionLabel: undefined,
  },
);

const emit = defineEmits<{
  (e: "action", value: string): void;
}>();

const actionLabel = computed(
  () => props.actionLabel ?? capitalize(props.action),
);

const formattedPrice = computed(() => {
  const price = props.whisper.price;
  if (!price) return "";
  return `${price.amount} ${price.currency}`;
});

function capitalize(value: string): string {
  return value.length ? value[0].toUpperCase() + value.slice(1) : value;
}

function onAction(): void {
  // Exactly one action per click.
  emit("action", props.action);
}
</script>

<style scoped>
.trade-toast {
  /* Click-through container: the overlay must not block the game. */
  pointer-events: none;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 13rem;
  max-width: 20rem;
  padding: 0.5rem 0.625rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 0.5rem;
  background: rgba(17, 20, 26, 0.82);
  color: #e6e6e6;
  font-size: 0.8125rem;
  line-height: 1.25;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(2px);
}

.trade-toast__body {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
  flex: 1 1 auto;
}

.trade-toast__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.trade-toast__player {
  font-weight: 600;
  color: #f2d98c;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trade-toast__league {
  flex: 0 0 auto;
  font-size: 0.6875rem;
  color: #8b93a1;
}

.trade-toast__item {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trade-toast__price {
  font-variant-numeric: tabular-nums;
  color: #9fd3ff;
}

.trade-toast__action {
  /* The one interactive element re-enables pointer events. */
  pointer-events: auto;
  flex: 0 0 auto;
  cursor: pointer;
  padding: 0.3125rem 0.625rem;
  border: 1px solid rgba(159, 211, 255, 0.35);
  border-radius: 0.375rem;
  background: rgba(45, 93, 140, 0.55);
  color: #eaf4ff;
  font-size: 0.75rem;
  font-weight: 600;
}

.trade-toast__action:hover {
  background: rgba(60, 120, 180, 0.7);
}

.trade-toast__action:active {
  background: rgba(40, 85, 128, 0.85);
}
</style>
