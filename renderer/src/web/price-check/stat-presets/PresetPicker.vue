<template>
  <div class="preset-picker">
    <select
      class="preset-picker__select"
      :value="modelValue ?? ''"
      @change="onChange"
    >
      <option value="">No preset</option>
      <option
        v-for="preset in presets"
        :key="preset.id"
        :value="preset.id"
      >
        {{ preset.name }}
      </option>
    </select>
  </div>
</template>

<script setup lang="ts">
import type { Preset } from "./logic";

defineProps<{
  presets: Preset[];
  modelValue: string | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: string | null): void;
}>();

function onChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  emit("update:modelValue", value === "" ? null : value);
}
</script>

<style scoped>
.preset-picker {
  display: inline-flex;
  align-items: center;
}

.preset-picker__select {
  appearance: none;
  background-color: #1b1b1f;
  color: #e6e6e6;
  border: 1px solid #3a3a42;
  border-radius: 4px;
  padding: 4px 24px 4px 8px;
  font-size: 12px;
  line-height: 1.2;
  cursor: pointer;
  background-image: linear-gradient(45deg, transparent 50%, #9a9aa5 50%),
    linear-gradient(135deg, #9a9aa5 50%, transparent 50%);
  background-position:
    calc(100% - 13px) center,
    calc(100% - 8px) center;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
}

.preset-picker__select:hover {
  border-color: #55555f;
}

.preset-picker__select:focus {
  outline: none;
  border-color: #6b6bff;
}

.preset-picker__select option {
  background-color: #1b1b1f;
  color: #e6e6e6;
}
</style>
