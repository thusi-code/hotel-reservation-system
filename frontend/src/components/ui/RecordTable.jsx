import { useState } from "react";

import PageHeader from "@/components/ui/PageHeader";
import AdminTable from "@/components/ui/AdminTable";

export default function RecordTable({
    rows,
    pageSize = 5,
    pageKey,
    description,
    accessory,
    children,
    state,
    columns,
    recordLabel,
    loading,
    label,
    emptyMessage,
    emptySubMessage
}) {
    const [pagination, setPagination] = useState({ pageKey, page: 1 });
    if (pagination.pageKey !== pageKey) {
        setPagination({ pageKey, page: 1 });
    }

    return (
        <section className="@container min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-3 p-5">
                <PageHeader
                    as="h2"
                    title={label}
                    description={description}
                    centered={false}
                    className="mb-0 sm:mb-0 md:mb-0"
                    titleClassName="text-lg sm:text-lg md:text-lg lg:text-lg font-semibold tracking-normal"
                    descriptionClassName="mt-1 sm:mt-1 text-sm sm:text-sm md:text-sm"
                />
                {accessory}
            </header>
            {children}
            {state ?? (
                <AdminTable
                    className="rounded-none border-0 border-t shadow-none [&_th]:whitespace-nowrap
                        [&_table]:min-w-[34rem]
                        [&_th]:py-3 [&_td]:h-[52px] [&_td:not([colspan])]:py-2 [&_td]:align-middle"
                    ariaLabel={label}
                    columns={columns}
                    data={rows}
                    loading={loading}
                    emptyMessage={emptyMessage}
                    emptySubMessage={emptySubMessage}
                    page={pagination.page}
                    clientPageSize={pageSize}
                    recordLabel={recordLabel}
                    onPageChange={page => setPagination({ pageKey, page })}
                />
            )}
        </section>
    );
}
