<template>
  <div class="saved-searches">
    <div class="saved-searches__header">
      <span class="saved-searches__title">Saved Searches</span>
      <button
        type="button"
        class="saved-searches__save"
        title="Save the current search"
        @click="emit('save')"
      >
        + Save current
      </button>
    </div>

    <div v-if="!searches.length" class="saved-searches__empty">
      No saved searches yet.
    </div>

    <ul v-else class="saved-searches__list">
      <li
        v-for="entry in searches"
        :key="entry.id"
        class="saved-searches__row"
      >
        <div v-if="editingId === entry.id" class="saved-searches__edit">
          <input
            ref="renameInput"
            v-model="draftName"
            class="saved-searches__input"
            type="text"
            @keydown.enter.prevent="commitRename(entry.id)"
            @keydown.esc.prevent="cancelRename"
          />
          <button
            type="button"
            class="saved-searches__btn"
            title="Confirm rename"
            @click="commitRename(entry.id)"
          >
            Save
          </button>
          <button
            type="button"
            class="saved-searches__btn"
            title="Cancel rename"
            @click="cancelRename"
          >
            Cancel
          </button>
        </div>

        <template v-else>
          <div class="saved-searches__meta">
            <span class="saved-searches__name" :title="entry.name">{{
              entry.name
            }}</span>
            <span v-if="entry.league" class="saved-searches__league">{{
              entry.league
            }}</span>
          </div>
          <div class="saved-searches__actions">
            <button
              type="button"
              class="saved-searches__btn"
              title="Open this search"
              @click="emit('open', entry.id)"
            >
              Open
            </button>
            <button
              type="button"
              class="saved-searches__btn"
              title="Re-run this search"
              @click="emit('rerun', entry.id)"
            >
              Re-run
            </button>
            <button
              type="button"
              class="saved-searches__btn"
              title="Rename this search"
              @click="startRename(entry)"
            >
              Rename
            </button>
            <button
              type="button"
              class="saved-searches__btn saved-searches__btn--danger"
              title="Delete this search"
              @click="emit('delete', entry.id)"
            >
              Delete
            </button>
          </div>
        </template>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref } from "vue";
import type { SavedSearch } from "./store";

defineProps<{
  searches: SavedSearch[];
}>();

const emit = defineEmits<{
  (e: "open", id: string): void;
  (e: "rerun", id: string): void;
  (e: "delete", id: string): void;
  (e: "rename", id: string, name: string): void;
  (e: "save"): void;
}>();

const editingId = ref<string | null>(null);
const draftName = ref("");
const renameInput = ref<HTMLInputElement | null>(null);

function startRename(entry: SavedSearch): void {
  editingId.value = entry.id;
  draftName.value = entry.name;
  void nextTick(() => {
    renameInput.value?.focus();
    renameInput.value?.select();
  });
}

function commitRename(id: string): void {
  const name = draftName.value.trim();
  if (name) {
    emit("rename", id, name);
  }
  cancelRename();
}

function cancelRename(): void {
  editingId.value = null;
  draftName.value = "";
}
</script>

<style scoped>
.saved-searches {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.5rem;
  color: #d4d4d4;
  background: #1b1b1b;
  font-size: 0.8125rem;
}

.saved-searches__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.saved-searches__title {
  font-weight: 600;
  color: #e5e5e5;
}

.saved-searches__save {
  padding: 0.125rem 0.5rem;
  color: #d4d4d4;
  background: #2f2f2f;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  cursor: pointer;
}

.saved-searches__save:hover {
  background: #3a3a3a;
}

.saved-searches__empty {
  padding: 0.5rem 0;
  color: #777;
}

.saved-searches__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.saved-searches__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.25rem 0.375rem;
  background: #232323;
  border: 1px solid #2d2d2d;
  border-radius: 0.25rem;
}

.saved-searches__meta {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  min-width: 0;
}

.saved-searches__name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: #e5e5e5;
}

.saved-searches__league {
  flex: none;
  color: #8a8a8a;
  font-size: 0.75rem;
}

.saved-searches__actions,
.saved-searches__edit {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  flex: none;
}

.saved-searches__edit {
  flex: 1;
  min-width: 0;
}

.saved-searches__input {
  flex: 1;
  min-width: 0;
  padding: 0.125rem 0.375rem;
  color: #e5e5e5;
  background: #161616;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
}

.saved-searches__btn {
  padding: 0.125rem 0.375rem;
  color: #d4d4d4;
  background: #2f2f2f;
  border: 1px solid #3f3f3f;
  border-radius: 0.25rem;
  cursor: pointer;
}

.saved-searches__btn:hover {
  background: #3a3a3a;
}

.saved-searches__btn--danger:hover {
  background: #5a1f1f;
  border-color: #7a2a2a;
  color: #f0caca;
}
</style>
