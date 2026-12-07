export type FilterTab = "all" | "unread" | "ai" | "people" | "archived";

export const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "ai", label: "AI Shop" },
  { id: "people", label: "People" },
  { id: "archived", label: "Archived" },
];
