
import {
    useState,
    useEffect,
    useRef,
    useId
} from 'react';

import {
    ChevronDown,
    Check,
    X,
    Search
} from 'lucide-react';

import { cn } from '@/lib/utils';

// ========================================
// HELPER FUNCTIONS
// ========================================

const isValidValue = (value) => (
    (typeof value === 'string' && value.trim() !== '') ||
    (typeof value === 'number' && Number.isFinite(value))
);

const uniqueValues = (values) => {
    const seen = new Set();

    return values.filter(value => {
        if (!isValidValue(value)) return false;

        const key = String(value);

        if (seen.has(key)) return false;

        seen.add(key);
        return true;
    });
};

// ========================================
// FORM MULTI SELECT COMPONENT
// ========================================

const FormMultiSelect = ({
    id,
    label,
    name,
    options = [],
    placeholder = 'Select options...',
    values = [],
    onChange,
    onBlur,
    error,
    required = false,
    icon: Icon,
    disabled = false,
    maxSelections = null,
    emptyMessage = 'No options found',
    showLimitLabel = false,
    helperText = '',
    className = '',
    inputClassName = '',
    labelClassName = ''
}) => {

    // ========================================
    // STATE AND REFERENCES
    // ========================================

    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);

    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);

    const autoId = useId();

    const inputId = id ?? autoId;
    const listId = `${inputId}-list`;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;
    const countId = `${inputId}-count`;

    const isOpen = open && !disabled;
    const hasError = Boolean(error);

    // ========================================
    // NORMALIZE SELECTED VALUES
    // ========================================

    const safeValues = uniqueValues(
        Array.isArray(values) ? values : []
    );

    const selectedKeys = new Set(
        safeValues.map(value => String(value))
    );

    // ========================================
    // NORMALIZE OPTIONS
    // ========================================

    const optionMap = new Map();

    if (Array.isArray(options)) {
        options.forEach(option => {

            if (!option || !isValidValue(option.value)) {
                return;
            }

            const key = String(option.value);

            if (!optionMap.has(key)) {
                optionMap.set(key, option);
            }
        });
    }

    const safeOptions = Array.from(optionMap.values());

    // ========================================
    // SELECTION LIMIT
    // ========================================

    const safeMaxSelections =
        maxSelections !== null &&
        maxSelections !== undefined &&
        maxSelections !== '' &&
        Number.isFinite(Number(maxSelections))
            ? Math.max(
                0,
                Math.floor(Number(maxSelections))
            )
            : null;

    const isMaxReached =
        safeMaxSelections !== null &&
        safeValues.length >= safeMaxSelections;

    // ========================================
    // SEARCH AND FILTERING
    // ========================================

    const searchTerm = search.trim().toLowerCase();

    const filteredOptions = safeOptions.filter(option =>
        String(option.label ?? option.value)
            .toLowerCase()
            .includes(searchTerm)
    );

    const isSelected = (value) =>
        selectedKeys.has(String(value));

    const isOptionDisabled = (option) =>
        Boolean(
            disabled ||
            option.disabled ||
            (!isSelected(option.value) && isMaxReached)
        );

    const activeOption = isOpen
        ? filteredOptions[activeIndex]
        : undefined;

    // ========================================
    // OPTION LABEL AND ICON
    // ========================================

    const getLabel = (value) =>
        optionMap.get(String(value))?.label ??
        String(value);

    const getIcon = (value) =>
        optionMap.get(String(value))?.icon;

    // ========================================
    // CHANGE HANDLER
    // ========================================

    const emitChange = (newValues) => {

        if (
            disabled ||
            typeof onChange !== 'function'
        ) {
            return;
        }

        onChange({
            target: {
                name,
                value: uniqueValues(newValues)
            }
        });
    };

    // ========================================
    // DROPDOWN HANDLERS
    // ========================================

    const closeDropdown = () => {
        setOpen(false);
        setSearch('');
        setActiveIndex(-1);
    };

    const openDropdown = () => {

        if (disabled) return;

        setOpen(true);

        const firstEnabledIndex =
            filteredOptions.findIndex(
                option => !isOptionDisabled(option)
            );

        setActiveIndex(firstEnabledIndex);
    };

    // ========================================
    // SELECT OR DESELECT OPTION
    // ========================================

    const handleSelect = (option) => {

        if (isOptionDisabled(option)) return;

        if (isSelected(option.value)) {

            emitChange(
                safeValues.filter(
                    value =>
                        String(value) !== String(option.value)
                )
            );

        } else {

            emitChange([
                ...safeValues,
                option.value
            ]);
        }

        setSearch('');
        setActiveIndex(-1);

        inputRef.current?.focus();
    };

    // ========================================
    // REMOVE SELECTED CHIP
    // ========================================

    const handleRemove = (value) => {

        if (disabled) return;

        emitChange(
            safeValues.filter(
                item => String(item) !== String(value)
            )
        );

        setActiveIndex(-1);

        inputRef.current?.focus();
    };

    // ========================================
    // CLEAR ALL SELECTIONS
    // ========================================

    const handleClearAll = () => {

        if (disabled) return;

        emitChange([]);

        closeDropdown();

        inputRef.current?.focus();
    };

    // ========================================
    // SEARCH INPUT HANDLER
    // ========================================

    const handleSearch = (event) => {

        if (disabled) return;

        const newSearch = event.target.value;

        setSearch(newSearch);
        setOpen(true);

        const firstEnabledIndex = safeOptions
            .filter(option =>
                String(option.label ?? option.value)
                    .toLowerCase()
                    .includes(
                        newSearch.trim().toLowerCase()
                    )
            )
            .findIndex(
                option => !isOptionDisabled(option)
            );

        setActiveIndex(firstEnabledIndex);
    };

    // ========================================
    // OUTSIDE CLICK HANDLING
    // ========================================

    useEffect(() => {

        if (!isOpen) return;

        const handleOutsideClick = (event) => {

            if (
                containerRef.current &&
                !containerRef.current.contains(event.target)
            ) {
                setOpen(false);
                setSearch('');
                setActiveIndex(-1);
            }
        };

        document.addEventListener(
            'pointerdown',
            handleOutsideClick
        );

        return () => {
            document.removeEventListener(
                'pointerdown',
                handleOutsideClick
            );
        };

    }, [isOpen]);

    // ========================================
    // DISABLED STATE
    // ========================================

    // Reset only transient dropdown state before committing a disabled input.
    if (disabled && (open || search !== '' || activeIndex !== -1)) {
        closeDropdown();
    }

    // ========================================
    // NATIVE FORM VALIDATION
    // ========================================

    useEffect(() => {

        let message = '';

        if (!disabled) {

            if (required && safeValues.length === 0) {
                message = 'Please select at least one option.';
            }

            else if (
                safeMaxSelections !== null &&
                safeValues.length > safeMaxSelections
            ) {
                message =
                    `Select a maximum of ${safeMaxSelections} options.`;
            }
        }

        inputRef.current?.setCustomValidity(message);

    }, [
        required,
        disabled,
        safeValues.length,
        safeMaxSelections
    ]);

    // ========================================
    // SCROLL ACTIVE OPTION INTO VIEW
    // ========================================

    useEffect(() => {

        if (!isOpen || activeIndex < 0) return;

        listRef.current
            ?.children[activeIndex]
            ?.scrollIntoView({
                block: 'nearest'
            });

    }, [isOpen, activeIndex]);

    // ========================================
    // KEYBOARD NAVIGATION
    // ========================================

    const moveActiveOption = (direction) => {

        const count = filteredOptions.length;

        if (!count) return;

        let nextIndex = activeIndex;

        if (nextIndex < 0 || nextIndex >= count) {
            nextIndex = direction > 0 ? -1 : 0;
        }

        for (let index = 0; index < count; index++) {

            nextIndex =
                (nextIndex + direction + count) % count;

            if (
                !isOptionDisabled(
                    filteredOptions[nextIndex]
                )
            ) {
                setActiveIndex(nextIndex);
                return;
            }
        }

        setActiveIndex(-1);
    };

    const handleKeyDown = (event) => {

        if (disabled || event.nativeEvent.isComposing) {
            return;
        }

        switch (event.key) {

            case 'ArrowDown':
                event.preventDefault();

                if (!isOpen) {
                    openDropdown();
                } else {
                    moveActiveOption(1);
                }

                break;

            case 'ArrowUp':
                event.preventDefault();

                if (!isOpen) {

                    setOpen(true);

                    const lastEnabledIndex =
                        filteredOptions.findLastIndex(
                            option => !isOptionDisabled(option)
                        );

                    setActiveIndex(lastEnabledIndex);

                } else {
                    moveActiveOption(-1);
                }

                break;

            case 'Enter':
                if (isOpen) {

                    event.preventDefault();

                    if (
                        activeOption &&
                        !isOptionDisabled(activeOption)
                    ) {
                        handleSelect(activeOption);
                    }
                }

                break;

            case 'Escape':
                if (isOpen) {
                    event.preventDefault();
                    event.stopPropagation();
                    closeDropdown();
                }

                break;

            case 'Backspace':
                if (!search && safeValues.length > 0) {

                    event.preventDefault();

                    handleRemove(
                        safeValues[safeValues.length - 1]
                    );
                }

                break;

            case 'Tab':
                closeDropdown();
                break;

            default:
                break;
        }
    };

    // ========================================
    // BLUR HANDLING
    // ========================================

    const handleBlur = (event) => {

        if (
            containerRef.current?.contains(
                event.relatedTarget
            )
        ) {
            return;
        }

        closeDropdown();

        if (typeof onBlur === 'function') {
            onBlur(event);
        }
    };

    // ========================================
    // ACCESSIBILITY
    // ========================================

    const describedBy = [
        hasError ? errorId : null,
        helperText ? helperId : null,
        countId
    ].filter(Boolean).join(' ');

    // ========================================
    // COMPONENT UI
    // ========================================

    return (
        <div
            ref={containerRef}
            onBlur={handleBlur}
            className={cn("mb-4", className)}
        >

            {/* Label */}
            {label && (
                <label
                    htmlFor={inputId}
                    className={cn(
                        "mb-2 flex flex-wrap items-center gap-1",
                        "text-sm font-medium text-foreground",
                        disabled && "opacity-60",
                        labelClassName
                    )}
                >
                    {Icon && (
                        <Icon
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                        />
                    )}

                    {label}

                    {required && (
                        <span
                            className="text-destructive"
                            aria-hidden="true"
                        >
                            *
                        </span>
                    )}

                    {safeMaxSelections !== null && (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                            (Max {safeMaxSelections})
                        </span>
                    )}

                    {showLimitLabel &&
                        safeMaxSelections === null && (
                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                                (Unlimited)
                            </span>
                        )}
                </label>
            )}

            {/* MultiSelect Container */}
            <div className="relative">

                {/* Chips and Search Input */}
                <div
                    className={cn(
                        "min-h-11 w-full rounded-xl",
                        "border border-input bg-card",
                        "flex items-center gap-2",
                        "px-3 py-2",
                        "transition-all duration-200",

                        "focus-within:border-blue-400",
                        "focus-within:ring-2",
                        "focus-within:ring-blue-100",

                        disabled &&
                        "bg-muted opacity-60 cursor-not-allowed",

                        hasError && [
                            "border-destructive",
                            "ring-1 ring-destructive",
                            "focus-within:border-destructive",
                            "focus-within:ring-destructive/20"
                        ]
                    )}
                >

                    {/* Selected Chips */}
                    <div className="flex flex-1 min-w-0 flex-wrap items-center gap-1.5">

                        {safeValues.map(value => (

                            <span
                                key={String(value)}
                                className={cn(
                                    "inline-flex items-center gap-1",
                                    "max-w-full rounded-lg",
                                    "bg-indigo-100 text-indigo-700",
                                    "px-2 py-1 text-sm"
                                )}
                            >

                                {getIcon(value) && (
                                    <span aria-hidden="true">
                                        {getIcon(value)}
                                    </span>
                                )}

                                <span className="min-w-0 break-words">
                                    {getLabel(value)}
                                </span>

                                {/* Remove Chip */}
                                {!disabled && (
                                    <button
                                        type="button"
                                        aria-label={`Remove ${getLabel(value)}`}
                                        onMouseDown={event =>
                                            event.preventDefault()
                                        }
                                        onClick={() =>
                                            handleRemove(value)
                                        }
                                        className={cn(
                                            "shrink-0 p-0.5 rounded",
                                            "hover:bg-indigo-200",
                                            "transition-colors",
                                            "focus-visible:outline-none",
                                            "focus-visible:ring-2",
                                            "focus-visible:ring-indigo-400"
                                        )}
                                    >
                                        <X
                                            size={13}
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}

                            </span>
                        ))}

                        {/* Search Input */}
                        <input
                            ref={inputRef}
                            id={inputId}
                            type="text"
                            role="combobox"
                            value={search}
                            onChange={handleSearch}
                            onKeyDown={handleKeyDown}
                            onClick={() => {
                                if (!isOpen) openDropdown();
                            }}
                            disabled={disabled}
                            autoComplete="off"
                            placeholder={
                                isMaxReached
                                    ? 'Limit reached'
                                    : safeValues.length > 0
                                        ? 'Add more...'
                                        : placeholder
                            }
                            aria-label={
                                !label ? placeholder : undefined
                            }
                            aria-expanded={isOpen}
                            aria-haspopup="listbox"
                            aria-controls={
                                isOpen ? listId : undefined
                            }
                            aria-autocomplete="list"
                            aria-required={required || undefined}
                            aria-invalid={hasError || undefined}
                            aria-describedby={describedBy}
                            aria-activedescendant={
                                activeOption
                                    ? `${listId}-option-${activeIndex}`
                                    : undefined
                            }
                            className={cn(
                                "min-w-[80px] flex-1 w-0",
                                "bg-transparent outline-none",
                                "text-sm text-foreground",
                                "placeholder:text-gray-400",
                                "disabled:cursor-not-allowed",
                                inputClassName
                            )}
                        />

                    </div>

                    {/* Action Buttons */}
                    <div className="flex shrink-0 items-center gap-1">

                        {/* Clear All */}
                        {safeValues.length > 0 && !disabled && (
                            <button
                                type="button"
                                aria-label="Clear all selections"
                                onMouseDown={event =>
                                    event.preventDefault()
                                }
                                onClick={handleClearAll}
                                className={cn(
                                    "p-1 rounded",
                                    "text-muted-foreground",
                                    "hover:text-destructive",
                                    "transition-colors",
                                    "focus-visible:outline-none",
                                    "focus-visible:ring-2",
                                    "focus-visible:ring-ring"
                                )}
                            >
                                <X
                                    size={16}
                                    aria-hidden="true"
                                />
                            </button>
                        )}

                        {/* Dropdown Trigger */}
                        <button
                            type="button"
                            disabled={disabled}
                            aria-label={
                                isOpen
                                    ? 'Close options'
                                    : 'Open options'
                            }
                            aria-expanded={isOpen}
                            onMouseDown={event =>
                                event.preventDefault()
                            }
                            onClick={() => {

                                if (isOpen) {
                                    closeDropdown();
                                } else {
                                    openDropdown();
                                }

                                inputRef.current?.focus();
                            }}
                            className={cn(
                                "p-1 rounded",
                                "text-muted-foreground",
                                "hover:text-foreground",
                                "transition-colors",
                                "disabled:cursor-not-allowed",
                                "focus-visible:outline-none",
                                "focus-visible:ring-2",
                                "focus-visible:ring-ring"
                            )}
                        >
                            <ChevronDown
                                size={17}
                                aria-hidden="true"
                                className={cn(
                                    "motion-safe:transition-transform",
                                    "duration-200",
                                    isOpen && "rotate-180"
                                )}
                            />
                        </button>

                    </div>
                </div>

                {/* Dropdown */}
                {isOpen && (
                    <div
                        className={cn(
                            "absolute left-0 right-0 top-full",
                            "mt-2 z-50",
                            "rounded-xl shadow-lg",
                            "border border-border bg-card",
                            "overflow-hidden"
                        )}
                    >

                        <ul
                            ref={listRef}
                            id={listId}
                            role="listbox"
                            aria-multiselectable="true"
                            aria-label={label || placeholder}
                            className="max-h-60 overflow-y-auto p-1"
                        >

                            {filteredOptions.map((option, index) => {

                                const selected =
                                    isSelected(option.value);

                                const optionDisabled =
                                    isOptionDisabled(option);

                                const active =
                                    index === activeIndex;

                                return (
                                    <li
                                        key={String(option.value)}
                                        id={`${listId}-option-${index}`}
                                        role="option"
                                        aria-selected={selected}
                                        aria-disabled={
                                            optionDisabled || undefined
                                        }
                                        onMouseDown={event =>
                                            event.preventDefault()
                                        }
                                        onMouseEnter={() => {
                                            if (!optionDisabled) {
                                                setActiveIndex(index);
                                            }
                                        }}
                                        onClick={() =>
                                            handleSelect(option)
                                        }
                                        className={cn(
                                            "flex items-center gap-2",
                                            "rounded-lg px-3 py-2",
                                            "text-sm text-foreground",
                                            "transition-colors duration-150",

                                            optionDisabled
                                                ? "opacity-40 cursor-not-allowed"
                                                : "cursor-pointer hover:bg-indigo-100",

                                            selected &&
                                            "bg-indigo-50 text-indigo-700 font-medium",

                                            active &&
                                            !optionDisabled &&
                                            "bg-indigo-100"
                                        )}
                                    >

                                        {option.icon && (
                                            <span
                                                className="shrink-0 text-lg"
                                                aria-hidden="true"
                                            >
                                                {option.icon}
                                            </span>
                                        )}

                                        <span className="flex-1 min-w-0 break-words">
                                            {option.label ?? option.value}
                                        </span>

                                        {selected && (
                                            <Check
                                                size={16}
                                                className="shrink-0 text-indigo-600"
                                                aria-hidden="true"
                                            />
                                        )}

                                    </li>
                                );
                            })}

                        </ul>

                        {/* Empty State */}
                        {filteredOptions.length === 0 && (
                            <div
                                role="status"
                                className="px-3 py-6 text-center text-sm text-muted-foreground"
                            >
                                <Search
                                    size={24}
                                    className="mx-auto mb-2 opacity-50"
                                    aria-hidden="true"
                                />

                                {emptyMessage}
                            </div>
                        )}

                        {/* Maximum Selection Notice */}
                        {isMaxReached && (
                            <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
                                Maximum selection limit reached.
                            </p>
                        )}

                    </div>
                )}

            </div>

            {/* Hidden Form Value */}
            {!disabled && name && (
                <input
                    type="hidden"
                    name={name}
                    value={JSON.stringify(safeValues)}
                />
            )}

            {/* Helper Text */}
            {helperText && (
                <p
                    id={helperId}
                    className="mt-1 text-xs text-muted-foreground break-words"
                >
                    {helperText}
                </p>
            )}

            {/* Error Message */}
            {hasError && (
                <p
                    id={errorId}
                    role="alert"
                    className="mt-1 text-sm text-destructive break-words"
                >
                    {error}
                </p>
            )}

            {/* Selected Count */}
            <p
                id={countId}
                aria-live="polite"
                className={cn(
                    "mt-1 text-xs",
                    isMaxReached
                        ? "text-indigo-600 font-medium"
                        : "text-muted-foreground"
                )}
            >
                {safeValues.length}{' '}
                option{safeValues.length !== 1 ? 's' : ''} selected

                {safeMaxSelections !== null &&
                    ` (max ${safeMaxSelections})`
                }
            </p>

        </div>
    );
};

export default FormMultiSelect;
