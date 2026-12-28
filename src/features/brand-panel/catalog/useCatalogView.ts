"use client";

import { useSyncExternalStore } from "react";
import { GalleryHorizontal, LayoutGrid } from "lucide-react";

export type CatalogViewMode = "grid" | "showcase";

export const CATALOG_VIEWS = [
  { id: "grid", label: "Grid", icon: LayoutGrid },
  { id: "showcase", label: "Showcase", icon: GalleryHorizontal },
] as const;

const KEY = "tf-catalog-view";
const listeners = new Set<() => void>();
// Holds the choice when storage is blocked
let current: CatalogViewMode | null = null;

function read(): CatalogViewMode {
  if (current) return current;
  try {
    return localStorage.getItem(KEY) === "showcase" ? "showcase" : "grid";
  } catch {
    return "grid";
  }
}

function save(next: CatalogViewMode) {
  current = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The server always renders the grid; the saved choice applies after hydration
export function useCatalogView() {
  const view = useSyncExternalStore(subscribe, read, (): CatalogViewMode => "grid");
  return [view, save] as const;
}
