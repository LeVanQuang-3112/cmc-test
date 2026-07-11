import { create } from 'zustand';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/lib/constants';
import type { Category, Status } from '@/types/document';

interface FilterState {
  search: string;
  status: Status | '';
  category: Category | '';
  page: number;
  pageSize: number;
  setSearch: (search: string) => void;
  setStatus: (status: Status | '') => void;
  setCategory: (category: Category | '') => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
}

export const useFilterStore = create<FilterState>((set) => ({
  search: '',
  status: '',
  category: '',
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  // Changing search/filter resets to page 1 so results stay consistent.
  setSearch: (search) => set({ search, page: DEFAULT_PAGE }),
  setStatus: (status) => set({ status, page: DEFAULT_PAGE }),
  setCategory: (category) => set({ category, page: DEFAULT_PAGE }),
  setPage: (page) => set({ page }),
  setPageSize: (pageSize) => set({ pageSize, page: DEFAULT_PAGE }),
}));
