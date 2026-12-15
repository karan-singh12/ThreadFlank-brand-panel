import type { FilterOption } from "@/components/ui/FilterMenu";

/** Reporting windows for the dashboard and insights period filter. */
export const PERIODS: readonly FilterOption[] = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];
