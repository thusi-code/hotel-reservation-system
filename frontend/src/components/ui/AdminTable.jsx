import {
    ChevronLeft,
    ChevronRight,
    Inbox,
    Loader2
} from 'lucide-react';

import { cn } from '@/lib/utils';

// ========================================
// HELPER FUNCTIONS
// ========================================

const normalizePage = (value) => {
    const number = Number(value);

    return Number.isFinite(number)
        ? Math.max(1, Math.floor(number))
        : 1;
};

const getColumnKey = (column, index) => {
    return column.id ??
        (typeof column.accessor === 'string'
            ? column.accessor
            : `column-${index}`);
};

const getCellValue = (row, column, rowIndex) => {

    // Custom cell rendering
    if (typeof column.render === 'function') {
        return column.render(row, rowIndex);
    }

    let value;

    // Function accessor
    if (typeof column.accessor === 'function') {
        value = column.accessor(row);
    }

    // String accessor and nested properties
    else if (typeof column.accessor === 'string') {
        value = column.accessor
            .split('.')
            .reduce((acc, key) => acc?.[key], row);
    }

    // Empty value handling
    if (
        value === null ||
        value === undefined ||
        (typeof value === 'string' && value.trim() === '') ||
        (typeof value === 'number' && !Number.isFinite(value))
    ) {
        return '—';
    }

    // Boolean handling
    if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No';
    }

    // Display primitive values
    if (
        typeof value === 'string' ||
        typeof value === 'number'
    ) {
        return String(value);
    }

    return '—';
};

// ========================================
// ADMIN TABLE COMPONENT
// ========================================

const AdminTable = ({
    columns = [],
    data = [],
    loading = false,
    emptyMessage = 'No records found',
    emptySubMessage = 'Try adjusting your filters or search terms.',
    page = 1,
    totalPages = 1,
    totalRecords = 0,
    recordSummary,
    clientPageSize,
    recordLabel = 'record',
    recordLabelPlural = `${recordLabel}s`,
    onPageChange,
    rowKey,
    skeletonRows = 5,
    ariaLabel = 'Records table',
    className = ''
}) => {

    // ========================================
    // SAFE DATA AND PAGINATION
    // ========================================

    const safeColumns = Array.isArray(columns)
        ? columns
        : [];

    const safeData = Array.isArray(data)
        ? data
        : [];

    const paginateLocally = Number.isInteger(clientPageSize) &&
        clientPageSize > 0 && typeof onPageChange === 'function';
    const safeTotalPages = normalizePage(
        paginateLocally ? Math.ceil(safeData.length / clientPageSize) : totalPages
    );

    const currentPage = Math.min(
        normalizePage(page),
        safeTotalPages
    );

    const start = paginateLocally ? (currentPage - 1) * clientPageSize : 0;
    const visibleRows = paginateLocally
        ? safeData.slice(start, start + clientPageSize)
        : safeData;

    const label = safeData.length === 1 ? recordLabel : recordLabelPlural;
    const range = safeData.length
        ? `Showing ${start + 1}–${start + visibleRows.length} of ${safeData.length} ${label}`
        : `0 ${label}`;
    const summary = recordSummary ?? (paginateLocally ? range : null);

    const safeSkeletonRows = Math.min(
        normalizePage(skeletonRows),
        20
    );

    const hasPagination =
        safeTotalPages > 1 &&
        typeof onPageChange === 'function';

    // No columns provided
    if (!safeColumns.length) return null;

    // ========================================
    // PAGE CHANGE HANDLER
    // ========================================

    const handlePageChange = (newPage) => {

        if (
            loading ||
            typeof onPageChange !== 'function'
        ) {
            return;
        }

        const clampedPage = Math.min(
            normalizePage(newPage),
            safeTotalPages
        );

        if (clampedPage !== currentPage) {
            onPageChange(clampedPage);
        }
    };

    // ========================================
    // ROW KEY HANDLER
    // ========================================

    const getRowKey = (row, index) => {

        if (typeof rowKey === 'function') {
            return rowKey(row, index) ?? index;
        }

        if (typeof rowKey === 'string') {
            return row?.[rowKey] ?? index;
        }

        return row?.id ?? row?._id ?? index;
    };

    // ========================================
    // PAGE NUMBERS
    // ========================================

    const visiblePageCount = Math.min(
        5,
        safeTotalPages
    );

    const startPage = Math.max(
        1,
        Math.min(
            currentPage - 2,
            safeTotalPages - visiblePageCount + 1
        )
    );

    const pageNumbers = Array.from(
        { length: visiblePageCount },
        (_, index) => startPage + index
    );

    // ========================================
    // TABLE UI
    // ========================================

    return (
        <div
            aria-busy={loading}
            className={cn(
                "bg-card/80 backdrop-blur-md",
                "rounded-2xl border border-border",
                "shadow-sm overflow-hidden",
                className
            )}
        >

            {/* Responsive Table Container */}
            <div className="overflow-x-auto">

                <table
                    aria-label={ariaLabel}
                    className="w-full text-left text-sm text-card-foreground"
                >

                    {/* Table Header */}
                    <thead
                        className={cn(
                            "bg-muted/70",
                            "border-b border-border",
                            "text-xs uppercase font-semibold",
                            "text-muted-foreground tracking-wider"
                        )}
                    >
                        <tr>
                            {safeColumns.map((column, index) => (
                                <th
                                    key={getColumnKey(column, index)}
                                    scope="col"
                                    className={cn(
                                        "px-5 py-3.5",
                                        column.className,
                                        column.headerClassName
                                    )}
                                >
                                    {column.header}
                                </th>
                            ))}
                        </tr>
                    </thead>

                    {/* Table Body */}
                    <tbody className="divide-y divide-border/80">

                        {/* Loading State */}
                        {loading ? (

                            Array.from({
                                length: safeSkeletonRows
                            }).map((_, rowIndex) => (

                                <tr
                                    key={`skeleton-${rowIndex}`}
                                    aria-hidden="true"
                                >
                                    {safeColumns.map((column, columnIndex) => (
                                        <td
                                            key={getColumnKey(column, columnIndex)}
                                            className={cn(
                                                "px-5 py-4 align-middle",
                                                column.className,
                                                column.cellClassName
                                            )}
                                        >
                                            <div
                                                className={cn(
                                                    "h-4 rounded bg-muted",
                                                    "motion-safe:animate-pulse"
                                                )}
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))

                        ) : visibleRows.length === 0 ? (

                            /* Empty State */
                            <tr>
                                <td
                                    colSpan={safeColumns.length}
                                    className="px-6 py-12 text-center"
                                >
                                    <Inbox
                                        aria-hidden="true"
                                        className="w-12 h-12 mx-auto mb-2 text-gray-300 stroke-[1.5]"
                                    />

                                    <p className="text-base font-semibold text-muted-foreground">
                                        {emptyMessage}
                                    </p>

                                    {emptySubMessage && (
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            {emptySubMessage}
                                        </p>
                                    )}
                                </td>
                            </tr>

                        ) : (

                            /* Data Rows */
                            visibleRows.map((row, rowIndex) => (

                                <tr
                                    key={getRowKey(row, rowIndex)}
                                    className="hover:bg-purple-50/30 transition-colors"
                                >
                                    {safeColumns.map((column, columnIndex) => (

                                        <td
                                            key={getColumnKey(column, columnIndex)}
                                            className={cn(
                                                "px-5 py-4 align-middle",
                                                column.className,
                                                column.cellClassName
                                            )}
                                        >
                                            {getCellValue(
                                                row,
                                                column,
                                                rowIndex
                                            )}
                                        </td>

                                    ))}
                                </tr>
                            ))
                        )}

                    </tbody>
                </table>
            </div>

            {/* Loading Indicator */}
            {loading && (
                <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center justify-center gap-2 py-3 text-sm text-muted-foreground"
                >
                    <Loader2
                        aria-hidden="true"
                        className="w-4 h-4 text-purple-600 motion-safe:animate-spin"
                    />

                    Loading data...
                </div>
            )}

            {/* Pagination Controls */}
            {(hasPagination || (summary && !loading)) && (

                <nav
                    aria-label="Table pagination"
                    className={cn(
                        "px-5 py-3 border-t border-border",
                        "flex flex-wrap",
                        "items-center justify-between gap-3",
                        "text-xs text-muted-foreground"
                    )}
                >

                    {/* Pagination Information */}
                    {summary ? (
                        <div aria-live="polite">{summary}</div>
                    ) : (
                        <p>
                            Showing page{' '}

                            <span className="font-semibold text-foreground">
                                {currentPage}
                            </span>

                            {' '}of{' '}

                            <span className="font-semibold text-foreground">
                                {safeTotalPages}
                            </span>

                            {totalRecords > 0 &&
                                ` (${totalRecords} total items)`
                            }
                        </p>
                    )}

                    {/* Pagination Buttons */}
                    <div className={cn(
                        "ml-auto flex flex-wrap items-center justify-end gap-1.5",
                        !hasPagination && "hidden"
                    )}>

                        {/* Previous Page */}
                        <button
                            type="button"
                            onClick={() =>
                                handlePageChange(currentPage - 1)
                            }
                            disabled={loading || currentPage <= 1}
                            aria-label="Previous page"
                            className={cn(
                                "p-1.5 rounded-lg border border-border",
                                "hover:bg-muted transition-colors",
                                "disabled:opacity-40",
                                "disabled:cursor-not-allowed",
                                "focus-visible:outline-none",
                                "focus-visible:ring-2 focus-visible:ring-ring"
                            )}
                        >
                            <ChevronLeft size={16} />
                        </button>

                        {/* Page Numbers */}
                        {pageNumbers.map((pageNumber) => (

                            <button
                                key={pageNumber}
                                type="button"
                                disabled={loading}
                                onClick={() =>
                                    handlePageChange(pageNumber)
                                }
                                aria-label={`Page ${pageNumber}`}
                                aria-current={
                                    currentPage === pageNumber
                                        ? 'page'
                                        : undefined
                                }
                                className={cn(
                                    "min-w-7 h-7 px-1.5 rounded-lg",
                                    "font-medium transition-colors",
                                    "disabled:cursor-not-allowed",
                                    "disabled:opacity-50",
                                    "focus-visible:outline-none",
                                    "focus-visible:ring-2 focus-visible:ring-ring",

                                    currentPage === pageNumber
                                        ? "bg-purple-50 text-purple-700 ring-1 ring-purple-200"
                                        : "hover:bg-muted text-muted-foreground"
                                )}
                            >
                                {pageNumber}
                            </button>

                        ))}

                        {/* Next Page */}
                        <button
                            type="button"
                            onClick={() =>
                                handlePageChange(currentPage + 1)
                            }
                            disabled={
                                loading ||
                                currentPage >= safeTotalPages
                            }
                            aria-label="Next page"
                            className={cn(
                                "p-1.5 rounded-lg border border-border",
                                "hover:bg-muted transition-colors",
                                "disabled:opacity-40",
                                "disabled:cursor-not-allowed",
                                "focus-visible:outline-none",
                                "focus-visible:ring-2 focus-visible:ring-ring"
                            )}
                        >
                            <ChevronRight size={16} />
                        </button>

                    </div>
                </nav>
            )}

        </div>
    );
};

export default AdminTable;
