import { Search, RotateCcw } from 'lucide-react';
import Button from '@/components/ui/Button';

const FilterBar = ({
    searchValue = '',
    onSearchChange,
    searchPlaceholder = 'Search...',
    filters = [],
    onReset,
    rightActions = null,
    className = '',
}) => {
    return (
        <div
            className={`bg-white/80 backdrop-blur-md rounded-2xl border
            border-black/5 shadow-sm p-4 mb-6 ${className}`}
        >
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">

                    {/* Search Input */}
                    {onSearchChange && (
                        <div className="relative w-full sm:min-w-[240px] flex-1 max-w-md">
                            <Search
                                size={18}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                                aria-hidden="true"
                            />

                            <input
                                type="search"
                                value={searchValue}
                                onChange={(e) => onSearchChange(e.target.value)}
                                placeholder={searchPlaceholder}
                                aria-label={searchPlaceholder}
                                className="w-full pl-10 pr-4 py-2 text-sm bg-gray-50/80 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition"
                            />
                        </div>
                    )}

                    {/* Dropdown Filters */}
                    {filters.map((filter) => (
                        <div
                            key={filter.name || filter.label}
                            className="flex items-center gap-1.5"
                        >
                            {filter.icon && (
                                <span
                                    className="text-gray-400"
                                    aria-hidden="true"
                                >
                                    {filter.icon}
                                </span>
                            )}

                            <select
                                value={filter.value}
                                onChange={(e) => filter.onChange(e.target.value)}
                                aria-label={filter.label}
                                className="text-sm bg-gray-50/80 border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition text-gray-700 font-medium cursor-pointer"
                            >
                                {filter.options.map((option) => (
                                    <option
                                        key={option.value}
                                        value={option.value}
                                    >
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ))}

                    {/* Reset Filters */}
                    {onReset && (
                        <Button
                            type="button"
                            onClick={onReset}
                            title="Reset Filters"
                            aria-label="Reset Filters"
                            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition flex items-center gap-1 text-xs font-medium"
                        >
                            <RotateCcw size={16} />
                            <span className="hidden sm:inline">Reset</span>
                        </Button>
                    )}
                </div>

                {/* Page Actions */}
                {rightActions && (
                    <div className="flex flex-wrap items-center gap-2 self-end lg:self-center">
                        {rightActions}
                    </div>
                )}
            </div>
        </div>
    );
};

export default FilterBar;