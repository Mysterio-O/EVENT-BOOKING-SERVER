import { PaginationMeta } from './sendResponse';

export interface PaginationInput {
  page?: number | string;
  limit?: number | string;
  sortBy?: string;
  sortOrder?: string;
}

export interface ParsedPagination {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export const parsePagination = (
  query: PaginationInput,
  allowedSortFields: readonly string[],
  defaultSortBy = 'createdAt',
  defaultSortOrder: 'asc' | 'desc' = 'desc'
): ParsedPagination => {
  const rawPage = Number(query.page) || 1;
  const rawLimit = Number(query.limit) || 10;

  const page = Math.max(1, Math.floor(rawPage));
  const limit = Math.min(50, Math.max(1, Math.floor(rawLimit)));
  const skip = (page - 1) * limit;

  const sortBy =
    query.sortBy && allowedSortFields.includes(query.sortBy)
      ? query.sortBy
      : defaultSortBy;

  const sortOrder: 'asc' | 'desc' =
    query.sortOrder === 'asc' || query.sortOrder === 'desc'
      ? query.sortOrder
      : defaultSortOrder;

  return { page, limit, skip, sortBy, sortOrder };
};

export const buildPaginationMeta = (
  page: number,
  limit: number,
  total: number
): PaginationMeta => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
