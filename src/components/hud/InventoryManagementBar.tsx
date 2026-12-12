import React, { useEffect, useRef } from 'react';
import { ArrowUpDown, LayoutGrid, List, Search, X } from 'lucide-react';
import type { InventoryViewMode } from './inventoryItemMeta.ts';

export interface SortOptionSpec<T extends string> {
  value: T;
  label: string;
}

export interface InventoryManagementBarProps<TSort extends string> {
  scope: 'backpack' | 'wardrobe';
  searchQuery: string;
  searchOpen: boolean;
  onToggleSearchOpen: (open: boolean) => void;
  onChangeSearchQuery: (query: string) => void;
  sortMode: TSort;
  sortOptions: ReadonlyArray<SortOptionSpec<TSort>>;
  onChangeSortMode: (mode: TSort) => void;
  viewMode: InventoryViewMode;
  onChangeViewMode: (mode: InventoryViewMode) => void;
  matchCount?: number;
}

export function InventoryManagementBar<TSort extends string>({
  scope,
  searchQuery,
  searchOpen,
  onToggleSearchOpen,
  onChangeSearchQuery,
  sortMode,
  sortOptions,
  onChangeSortMode,
  viewMode,
  onChangeViewMode,
  matchCount,
}: InventoryManagementBarProps<TSort>) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isExpanded = searchOpen || searchQuery.length > 0;

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  return (
    <div
      data-testid={`${scope}-management-bar`}
      className="flex items-center justify-between gap-1.5 shrink-0"
    >
      {/* Left: Collapsible Search Toggle / Inline Filter Input */}
      {isExpanded ? (
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search
            className="w-3.5 h-3.5 text-[#7dd3fc] absolute left-2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            data-testid={`${scope}-search-input`}
            aria-label={scope === 'wardrobe' ? 'Search Wardrobe gear' : 'Search Backpack items'}
            placeholder={
              scope === 'wardrobe'
                ? 'Search gear, socket, perk...'
                : 'Search name, role, recipe...'
            }
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                onChangeSearchQuery('');
                onToggleSearchOpen(false);
              }
            }}
            className="hud-input w-full min-h-[32px] pl-7 pr-7 py-1 text-[11px] font-medium text-[#ecf6ff] focus:outline-none focus:border-[#38bdf8]"
          />
          <button
            type="button"
            data-testid={`${scope}-search-clear-btn`}
            aria-label="Clear search"
            onClick={() => {
              onChangeSearchQuery('');
              onToggleSearchOpen(false);
            }}
            className="absolute right-1 w-6 h-6 rounded-[5px] flex items-center justify-center text-[#96b7d8] hover:text-[#ecf6ff] hover:bg-[#133258] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          data-testid={`${scope}-search-toggle-btn`}
          aria-label={scope === 'wardrobe' ? 'Open Wardrobe search' : 'Open Backpack search'}
          title="Search items (Press /)"
          onClick={() => onToggleSearchOpen(true)}
          className="min-h-[32px] px-2 py-1 rounded-[7px] border border-[#24456b] bg-[#081529]/90 hover:border-[#38bdf8]/80 text-[#96b7d8] hover:text-[#ecf6ff] text-[10px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <Search className="w-3.5 h-3.5 text-[#7dd3fc] shrink-0" />
          <span className="hidden sm:inline">Search</span>
        </button>
      )}

      {/* Right: Context-Aware Sort Selector + Grid/List View Toggle */}
      <div className="flex items-center gap-1.5 shrink-0">
        {searchQuery.trim().length > 0 && typeof matchCount === 'number' && (
          <span
            data-testid={`${scope}-search-match-count`}
            className="text-[9.5px] font-mono-num font-bold text-[#7dd3fc] px-1.5 py-0.5 rounded-[5px] bg-[#07182e] border border-[#24456b] hidden sm:inline"
          >
            {matchCount} found
          </span>
        )}

        <label className="relative inline-flex items-center shrink-0">
          <ArrowUpDown
            className="w-3 h-3 text-[#7dd3fc] absolute left-2 pointer-events-none"
            aria-hidden="true"
          />
          <select
            data-testid={`${scope}-sort-select`}
            aria-label={scope === 'wardrobe' ? 'Sort Wardrobe gear' : 'Sort Backpack items'}
            value={sortMode}
            onChange={(e) => onChangeSortMode(e.target.value as TSort)}
            className="min-h-[32px] pl-6 pr-5 py-1 rounded-[7px] border border-[#24456b] bg-[#081529] hover:border-[#38bdf8]/80 text-[10px] font-bold text-[#dceeff] cursor-pointer focus:outline-none focus:border-[#38bdf8]"
          >
            {sortOptions.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#071426] text-[#ecf6ff]">
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {/* Segmented Grid <-> List Toggle */}
        <div
          role="group"
          aria-label="Inventory view layout"
          className="inline-flex items-center rounded-[7px] border border-[#24456b] bg-[#061121] p-0.5 shrink-0"
        >
          <button
            type="button"
            data-testid={`${scope}-view-grid-btn`}
            aria-pressed={viewMode === 'grid'}
            aria-label="Grid view"
            title="Compact Grid View"
            onClick={() => onChangeViewMode('grid')}
            className={`min-w-[28px] min-h-[26px] rounded-[5px] flex items-center justify-center cursor-pointer transition-colors ${
              viewMode === 'grid'
                ? 'bg-[#0c3559] text-[#ecf6ff] shadow-[0_0_6px_rgba(56,189,248,0.25)]'
                : 'text-[#7ea6cc] hover:text-[#ecf6ff]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid={`${scope}-view-list-btn`}
            aria-pressed={viewMode === 'list'}
            aria-label="List view"
            title="Detail List View"
            onClick={() => onChangeViewMode('list')}
            className={`min-w-[28px] min-h-[26px] rounded-[5px] flex items-center justify-center cursor-pointer transition-colors ${
              viewMode === 'list'
                ? 'bg-[#0c3559] text-[#ecf6ff] shadow-[0_0_6px_rgba(56,189,248,0.25)]'
                : 'text-[#7ea6cc] hover:text-[#ecf6ff]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
