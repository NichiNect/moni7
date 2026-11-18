<script setup lang="ts">
import { ref, computed } from 'vue'
import type { CategoryInterface } from '@/models/category.model'
import CategoryTypeBadge from '~/components/scaffold/category/CategoryTypeBadge.vue'

export interface CategoryWithChildrenItem extends CategoryInterface {
  children?: CategoryInterface[]
}

const props = defineProps<{
  category: CategoryWithChildrenItem
}>()

defineEmits<{
  (e: 'edit', category: CategoryInterface): void
  (e: 'delete', category: CategoryInterface): void
  (e: 'create-sub', parent: CategoryInterface): void
}>()

const isExpanded = ref(false)
const hasChildren = computed(() => (props.category.children?.length ?? 0) > 0)
const isSubcategory = computed(() => !!props.category.parent_id)

const toggleExpand = () => {
  if (hasChildren.value) {
    isExpanded.value = !isExpanded.value
  }
}
</script>

<template>
  <div class="flex flex-col">
    <!-- Main Category Card -->
    <div
      class="bg-white rounded-2xl p-4 shadow-soft-sm border border-slate-100/80 transition-all flex items-center justify-between gap-3 group hover:border-slate-200"
      :class="{
        'rounded-b-none border-b-transparent': isExpanded && hasChildren,
        'cursor-pointer': hasChildren
      }"
      @click="toggleExpand"
    >
      <div class="flex items-center gap-3.5 min-w-0">
        <!-- Category Icon -->
        <div
          class="w-12 h-12 rounded-2xl flex items-center justify-center text-lg shrink-0 transition-transform group-hover:scale-105"
          :style="{ backgroundColor: category.color + '18', color: category.color }"
        >
          <i :class="`fa-solid ${category.icon}`"></i>
        </div>

        <!-- Name & Badges -->
        <div class="flex flex-col min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-sm font-bold text-slate-800 truncate">{{ category.name }}</span>
            <CategoryTypeBadge :type="category.type" />
            <span
              v-if="hasChildren"
              class="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded-full border border-brand-100/60"
            >
              <i class="fa-solid fa-layer-group text-[9px]"></i>
              {{ category.children!.length }} Sub
            </span>
          </div>
          <span class="text-xs text-slate-400 font-medium mt-0.5 truncate">
            {{ isSubcategory ? 'Sub-Kategori' : (category.type === 'income' ? 'Pemasukan' : 'Pengeluaran') }}
          </span>
        </div>
      </div>

      <!-- Actions -->
      <div class="flex items-center gap-1 shrink-0" @click.stop>
        <!-- Add Sub-category shortcut (only for root categories) -->
        <button
          v-if="!isSubcategory"
          type="button"
          class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-brand-50 text-slate-400 hover:text-brand-600 transition-colors"
          title="Tambah Sub-Kategori"
          aria-label="Tambah Sub-Kategori"
          @click="$emit('create-sub', category)"
        >
          <i class="fa-solid fa-plus text-xs"></i>
        </button>

        <!-- Edit -->
        <button
          type="button"
          class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-500 hover:text-brand-600 transition-colors"
          title="Edit Kategori"
          aria-label="Edit Kategori"
          @click="$emit('edit', category)"
        >
          <i class="fa-solid fa-pen text-xs"></i>
        </button>

        <!-- Delete -->
        <button
          type="button"
          class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
          title="Hapus Kategori"
          aria-label="Hapus Kategori"
          @click="$emit('delete', category)"
        >
          <i class="fa-solid fa-trash-can text-xs"></i>
        </button>

        <!-- Expand / Collapse chevron if has children -->
        <button
          v-if="hasChildren"
          type="button"
          class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-transform duration-200"
          :class="{ 'rotate-180': isExpanded }"
          title="Buka Sub-Kategori"
          aria-label="Buka Sub-Kategori"
          @click="isExpanded = !isExpanded"
        >
          <i class="fa-solid fa-chevron-down text-xs"></i>
        </button>
      </div>
    </div>

    <!-- Accordion Sub-categories List -->
    <div
      v-if="isExpanded && hasChildren"
      class="bg-slate-50/80 rounded-b-2xl border-x border-b border-slate-100/90 px-4 py-3 flex flex-col gap-2 transition-all shadow-inner"
    >
      <div
        v-for="sub in category.children"
        :key="sub.id"
        class="bg-white rounded-xl p-2.5 px-3 border border-slate-100 flex items-center justify-between gap-3 shadow-xs hover:border-slate-200 transition-colors cursor-pointer group/sub"
        @click="$emit('edit', sub)"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <i class="fa-solid fa-turn-up fa-rotate-90 text-slate-300 text-xs shrink-0 ml-1"></i>
          <div
            class="w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 group-hover/sub:scale-105 transition-transform"
            :style="{ backgroundColor: (sub.color || category.color) + '18', color: sub.color || category.color }"
          >
            <i :class="`fa-solid ${sub.icon || category.icon}`"></i>
          </div>
          <span class="text-xs font-semibold text-slate-700 truncate group-hover/sub:text-brand-600 transition-colors">{{ sub.name }}</span>
        </div>

        <div class="flex items-center gap-1 shrink-0" @click.stop>
          <button
            type="button"
            class="w-7 h-7 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 hover:text-brand-600 transition-colors"
            title="Edit Sub-Kategori"
            aria-label="Edit Sub-Kategori"
            @click="$emit('edit', sub)"
          >
            <i class="fa-solid fa-pen text-[10px]"></i>
          </button>
          <button
            type="button"
            class="w-7 h-7 flex items-center justify-center rounded-full hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
            title="Hapus Sub-Kategori"
            aria-label="Hapus Sub-Kategori"
            @click="$emit('delete', sub)"
          >
            <i class="fa-solid fa-trash-can text-[10px]"></i>
          </button>
        </div>
      </div>

      <!-- Add Sub-category inside expanded section -->
      <button
        type="button"
        class="mt-1 w-full py-2 px-3 rounded-xl border border-dashed border-brand-300 hover:border-brand-500 hover:bg-brand-50/50 text-xs font-semibold text-brand-600 flex items-center justify-center gap-1.5 transition-all"
        @click="$emit('create-sub', category)"
      >
        <i class="fa-solid fa-plus text-xs"></i>
        <span>Tambah Sub-kategori untuk {{ category.name }}</span>
      </button>
    </div>
  </div>
</template>
