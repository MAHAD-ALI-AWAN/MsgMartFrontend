export type FilterTab = "all" | "unread" | "ai" | "people";

export const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "ai", label: "AI Shop" },
  { id: "people", label: "Friends & Family" },
];
