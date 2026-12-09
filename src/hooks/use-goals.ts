"use client";

import type { Goal } from "@/app/goals/GoalCard";
import { useSyncedList } from "@/hooks/use-synced-list";

const NO_GOALS: Goal[] = [];

export function useGoals() {
  const { items, setItems, state, retry } = useSyncedList<Goal>("goals", NO_GOALS);
  return { goals: items, setGoals: setItems, state, retry };
}
