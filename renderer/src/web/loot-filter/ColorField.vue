<template>
  <div class="color-field">
    <span class="color-field__label">{{ label }}</span>
    <input
      class="color-field__swatch"
      type="color"
      :value="hex"
      @input="onHex(($event.target as HTMLInputElement).value)"
    />
    <label class="color-field__chan">
      R<input
        class="color-field__num"
        type="number"
        min="0"
        max="255"
        :value="modelValue.r"
        @input="onChannel('r', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <label class="color-field__chan">
      G<input
        class="color-field__num"
        type="number"
        min="0"
        max="255"
        :value="modelValue.g"
        @input="onChannel('g', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <label class="color-field__chan">
      B<input
        class="color-field__num"
        type="number"
        min="0"
        max="255"
        :value="modelValue.b"
        @input="onChannel('b', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <label class="color-field__chan">
      A<input
        class="color-field__num"
        type="number"
        min="0"
        max="255"
        :value="modelValue.a ?? 255"
        @input="onChannel('a', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <button
      type="button"
      class="color-field__remove"
      title="Remove this colour"
      @click="emit('remove')"
    >
      ×
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { FilterColor } from "./types";

const props = defineProps<{
  modelValue: FilterColor;
  label: string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: FilterColor): void;
  (e: "remove"): void;
}>();

function clamp(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHexByte(n: number): string {
  return clamp(n).toString(16).padStart(2, "0");
}

const hex = computed(
  () =>
    `#${toHexByte(props.modelValue.r)}${toHexByte(props.modelValue.g)}${toHexByte(
      props.modelValue.b,
    )}`,
);

function onHex(value: string): void {
  const m = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  if (!m) return;
  const hexDigits = m[1];
  emit("update:modelValue", {
    ...props.modelValue,
    r: parseInt(hexDigits.slice(0, 2), 16),
    g: parseInt(hexDigits.slice(2, 4), 16),
    b: parseInt(hexDigits.slice(4, 6), 16),
  });
}

function onChannel(channel: "r" | "g" | "b" | "a", value: string): void {
  emit("update:modelValue", {
    ...props.modelValue,
    [channel]: clamp(Number(value)),
  });
}
</script>

<style scoped>
.color-field {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  flex-wrap: wrap;
}

.color-field__label {
  min-width: 7.5rem;
  color: #c9c9c9;
}

.color-field__swatch {
  width: 1.5rem;
  height: 1.5rem;
  padding: 0;
  background: none;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  cursor: pointer;
}

.color-field__chan {
  display: inline-flex;
  align-items: center;
  gap: 0.125rem;
  color: #8a8a8a;
  font-size: 0.6875rem;
}

.color-field__num {
  width: 3rem;
  padding: 0.0625rem 0.25rem;
  color: #e5e5e5;
  background: #161616;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
}

.color-field__remove {
  margin-left: auto;
  width: 1.25rem;
  height: 1.25rem;
  color: #d4d4d4;
  background: #2f2f2f;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  line-height: 1;
  cursor: pointer;
}

.color-field__remove:hover {
  background: #5a1f1f;
  border-color: #7a2a2a;
  color: #f0caca;
}
</style>
