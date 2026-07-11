export const CATEGORIES = ['CONTRACT', 'INVOICE', 'REPORT', 'OTHER'] as const;
export const STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'] as const;

export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];

export interface Document {
  id: string;
  code: string;
  title: string;
  category: Category;
  status: Status;
  createdBy: string;
  createdAt: string; // ISO date string
}

export interface DocumentListParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: Status;
  category?: Category;
  createdBy?: string;
}

export interface DocumentListResult {
  data: Document[];
  total: number;
}
