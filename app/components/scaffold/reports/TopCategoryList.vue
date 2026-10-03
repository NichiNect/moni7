<script setup lang="ts">
import { ref } from 'vue'
import type { CategoryExpenseData } from '@/services/transaction.service'
import { formatCurrency } from '@/helpers/currency.helper'

interface Props {
  categories: CategoryExpenseData[]
  title?: string
}

withDefaults(defineProps<Props>(), {
  title: 'Kategori Teratas'
})

const expandedCatIds = ref<number[]>([])

const toggleExpand = (catId: number) => {
  if (expandedCatIds.value.includes(catId)) {
    expandedCatIds.value = expandedCatIds.value.filter((id) => id !== catId)
  } else {
    expandedCatIds.value.push(catId)
  }
}
</script>

<template>
  <div class="bg-white rounded-3xl p-5 shadow-soft-sm border border-slate-100/50">
    <h4 class="text-sm font-bold text-slate-800 mb-4">{{ title }}</h4>

    <div v-if="categories.length > 0" class="flex flex-col gap-3">
      <div
        v-for="(cat, index) in categories.slice(0, 5)"
        :key="cat.categoryId"
        class="flex flex-col rounded-2xl p-1 transition-colors hover:bg-slate-50/60"
      >
        <div
          class="flex items-center gap-3 cursor-pointer py-1"
          @click="cat.subcategories && cat.subcategories.length > 1 ? toggleExpand(cat.categoryId) : undefined"
        >
          <!-- Rank Badge -->
          <div
            class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0"
            :class="{
              'bg-amber-50 text-amber-600': index === 0,
              'bg-slate-50 text-slate-500': index > 0
            }"
          >
            {{ index + 1 }}
          </div>

          <!-- Category Icon -->
          <div
            class="w-8 h-8 rounded-xl flex items-center justify-center text-white text-xs flex-shrink-0"
            :style="{ backgroundColor: cat.categoryColor }"
          >
            <i :class="cat.categoryIcon"></i>
          </div>

          <!-- Category Info + Progress Bar -->
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] text-slate-700 font-semibold truncate flex items-center gap-1.5">
                {{ cat.categoryName }}
                <span
                  v-if="cat.subcategories && cat.subcategories.length > 1"
                  class="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500 font-medium"
                >
                  {{ cat.subcategories.length }} rincian
                </span>
              </span>
              <span class="text-[10px] font-bold text-slate-600 ml-2 flex-shrink-0">{{ formatCurrency(cat.total) }}</span>
            </div>
            <!-- Progress bar -->
            <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-500 ease-out"
                :style="{
                  width: `${cat.percentage}%`,
                  backgroundColor: cat.categoryColor
                }"
              ></div>
            </div>
          </div>

          <!-- Percentage & Expand chevron -->
          <div class="flex items-center gap-1 flex-shrink-0">
            <span class="text-[10px] font-bold text-slate-400 w-8 text-right">
              {{ cat.percentage }}%
            </span>
            <i
              v-if="cat.subcategories && cat.subcategories.length > 1"
              class="fa-solid fa-chevron-down text-[10px] text-slate-300 transition-transform duration-200"
              :class="{ 'rotate-180 text-brand-500': expandedCatIds.includes(cat.categoryId) }"
            ></i>
          </div>
        </div>

        <!-- Drill-down Sub-categories Accordion -->
        <Transition name="fade">
          <div
            v-if="cat.subcategories && cat.subcategories.length > 1 && expandedCatIds.includes(cat.categoryId)"
            class="mt-2 ml-9 pl-3.5 pr-2 py-2 border-l-2 border-slate-100 flex flex-col gap-2 bg-slate-50/50 rounded-r-xl"
          >
            <div
              v-for="sub in cat.subcategories"
              :key="sub.categoryId"
              class="flex items-center justify-between text-xs"
            >
              <div class="flex items-center gap-2 min-w-0">
                <div
                  class="w-5 h-5 rounded-lg flex items-center justify-center text-[10px] text-white flex-shrink-0"
                  :style="{ backgroundColor: sub.categoryColor }"
                >
                  <i :class="sub.categoryIcon"></i>
                </div>
                <span class="text-[11px] font-medium text-slate-600 truncate">{{ sub.categoryName }}</span>
              </div>
              <div class="flex items-center gap-2 flex-shrink-0">
                <span class="text-[10px] font-bold text-slate-700">{{ formatCurrency(sub.total) }}</span>
                <span class="text-[9px] font-semibold text-slate-400 w-7 text-right">({{ sub.percentage }}%)</span>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <!-- No data state -->
    <div v-else class="text-center py-4">
      <p class="text-xs text-slate-400 font-medium">Belum ada data kategori</p>
    </div>
  </div>
</template>
