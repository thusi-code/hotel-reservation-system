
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
// FORM COMBOBOX COMPONENT
// ========================================

const FormCombobox = ({
    id,
    label,
    name,
    options = [],
    placeholder = 'Select an option',
    value = '',
    onChange,
    onBlur,
    error,
    required = false,
    icon: Icon,
    disabled = false,
    clearable = true,
    searchable = true,
    onSearchChange,
    inlineOptions = false,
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

    const isOpen = open && !disabled;
    const hasError = Boolean(error);

    // ========================================
    // NORMALIZE OPTIONS
    // ========================================

    const safeOptions = Array.isArray(options)
        ? options.filter(option =>
            option &&
            option.value !== undefined &&
            option.value !== null &&
            option.value !== ''
        )
        : [];

    const selectedOption = safeOptions.find(
        option => String(option.value) === String(value)
    );

    const hasSelection = Boolean(selectedOption);

    // ========================================
    // SEARCH AND FILTERING
    // ========================================

    const searchTerm = search.trim().toLowerCase();

    const filteredOptions = safeOptions.filter(option => {

        if (!searchable || onSearchChange) return true;

        return String(option.label ?? '')
            .toLowerCase()
            .includes(searchTerm);
    });

    const displayValue = isOpen && searchable
        ? search
        : String(selectedOption?.label ?? '');

    const activeOption = isOpen
        ? filteredOptions[activeIndex]
        : undefined;

    // ========================================
    // DROPDOWN HANDLERS
    // ========================================

    const closeDropdown = () => {
        setOpen(false);
        if (search) onSearchChange?.('');
        setSearch('');
        setActiveIndex(-1);
    };

    const openDropdown = () => {

        if (disabled) return;

        setSearch('');
        setOpen(true);

        const selectedIndex = safeOptions.findIndex(
            option =>
                String(option.value) === String(value) &&
                !option.disabled
        );

        const firstEnabledIndex = safeOptions.findIndex(
            option => !option.disabled
        );

        setActiveIndex(
            selectedIndex >= 0
                ? selectedIndex
                : firstEnabledIndex
        );
    };

    // ========================================
    // EMIT VALUE CHANGE
    // ========================================

    const emitChange = (newValue) => {

        if (typeof onChange === 'function') {
            onChange({
                target: {
                    name,
                    value: newValue
                }
            });
        }
    };

    // ========================================
    // OPTION SELECTION
    // ========================================

    const handleSelect = (option) => {

        if (disabled || option.disabled) return;

        emitChange(option.value);

        closeDropdown();

        inputRef.current?.focus();
    };

    // ========================================
    // CLEAR SELECTION
    // ========================================

    const handleClear = () => {

        if (disabled) return;

        emitChange('');

        closeDropdown();

        inputRef.current?.focus();
    };

    // ========================================
    // SEARCH INPUT HANDLER
    // ========================================

    const handleSearch = (event) => {

        if (disabled || !searchable) return;

        const newSearch = event.target.value;

        setSearch(newSearch);
        onSearchChange?.(newSearch);
        setOpen(true);

        const firstMatch = onSearchChange ? 0 : safeOptions
            .filter(option =>
                String(option.label ?? '')
                    .toLowerCase()
                    .includes(newSearch.trim().toLowerCase())
            )
            .findIndex(option => !option.disabled);

        setActiveIndex(firstMatch);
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
                onSearchChange?.('');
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

    }, [isOpen, onSearchChange]);

    // ========================================
    // DISABLED STATE HANDLING
    // ========================================

    // Reset only transient dropdown state before committing a disabled input.
    if (disabled && (open || search !== '' || activeIndex !== -1)) {
        closeDropdown();
    }

    // ========================================
    // NATIVE FORM VALIDATION
    // ========================================

    useEffect(() => {

        inputRef.current?.setCustomValidity(
            required && !disabled && !hasSelection
                ? 'Please select an option.'
                : ''
        );

    }, [required, disabled, hasSelection, searchable]);

    // ========================================
    // SCROLL ACTIVE OPTION INTO VIEW
    // ========================================

    useEffect(() => {

        if (!isOpen || activeIndex < 0) return;

        const activeElement =
            listRef.current?.children[activeIndex];

        activeElement?.scrollIntoView({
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

        for (let index = 0; index < count; index++) {

            nextIndex =
                (nextIndex + direction + count) % count;

            if (!filteredOptions[nextIndex]?.disabled) {
                setActiveIndex(nextIndex);
                return;
            }
        }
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
                    openDropdown();

                    const lastEnabledIndex =
                        safeOptions.findLastIndex(
                            option => !option.disabled
                        );

                    setActiveIndex(lastEnabledIndex);

                } else {
                    moveActiveOption(-1);
                }

                break;

            case 'Enter':
                if (isOpen) {
                    event.preventDefault();

                    if (activeOption && !activeOption.disabled) {
                        handleSelect(activeOption);
                    }

                } else if (!searchable) {
                    event.preventDefault();
                    openDropdown();
                }

                break;

            case 'Escape':
                if (isOpen) {
                    event.preventDefault();
                    event.stopPropagation();
                    closeDropdown();
                }

                break;

            case 'Tab':
                closeDropdown();
                break;

            case ' ':
                if (!searchable) {
                    event.preventDefault();

                    if (isOpen && activeOption) {
                        handleSelect(activeOption);
                    } else {
                        openDropdown();
                    }
                }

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
            containerRef.current?.contains(event.relatedTarget)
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
        helperText ? helperId : null
    ].filter(Boolean).join(' ') || undefined;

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
                        "mb-2 flex items-center gap-1",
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
                </label>
            )}

            {/* Combobox Container */}
            <div className={inlineOptions ? "relative grid grid-cols-1" : "relative"}>

                {/* Searchable Input */}
                <input
                    ref={inputRef}
                    id={inputId}
                    type="text"
                    role="combobox"
                    value={displayValue}
                    placeholder={
                        isOpen && searchable
                            ? 'Search options...'
                            : placeholder
                    }
                    onChange={handleSearch}
                    onClick={() => {
                        if (!isOpen) openDropdown();
                    }}
                    onKeyDown={handleKeyDown}
                    disabled={disabled}
                    readOnly={!searchable}
                    autoComplete="off"
                    aria-label={!label ? placeholder : undefined}
                    aria-expanded={isOpen}
                    aria-haspopup="listbox"
                    aria-controls={isOpen ? listId : undefined}
                    aria-autocomplete={
                        searchable ? 'list' : 'none'
                    }
                    aria-required={required || undefined}
                    aria-invalid={hasError || undefined}
                    aria-describedby={describedBy}
                    aria-activedescendant={
                        activeOption
                            ? `${listId}-option-${activeIndex}`
                            : undefined
                    }
                    className={cn(
                        "h-11 w-full px-4",
                        inlineOptions && "col-start-1 row-start-1",
                        "rounded-xl border border-input",
                        "bg-card text-foreground",
                        "text-sm outline-none",
                        "placeholder:text-gray-400",
                        "transition-all duration-200",

                        "focus:border-blue-400",
                        "focus:ring-2 focus:ring-blue-100",

                        "disabled:bg-muted",
                        "disabled:cursor-not-allowed",
                        "disabled:opacity-60",

                        !searchable && "cursor-pointer",

                        inputClassName,

                        hasSelection && clearable
                            ? "pr-20"
                            : "pr-10",

                        hasError && [
                            "border-destructive",
                            "ring-1 ring-destructive",
                            "focus:border-destructive",
                            "focus:ring-destructive/20"
                        ]
                    )}
                />

                {/* Input Action Icons */}
                <div className={cn(
                    "flex items-center gap-2",
                    inlineOptions
                        ? "relative col-start-1 row-start-1 mr-3 place-self-center justify-self-end"
                        : "absolute right-3 top-1/2 -translate-y-1/2"
                )}>

                    {/* Clear Button */}
                    {clearable && hasSelection && !disabled && (
                        <button
                            type="button"
                            aria-label="Clear selection"
                            onMouseDown={event =>
                                event.preventDefault()
                            }
                            onClick={handleClear}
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
                            <X size={15} aria-hidden="true" />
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
                            "disabled:opacity-50",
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

                {/* Dropdown Content */}
                {isOpen && (
                    <div
                        className={cn(
                            !inlineOptions && "absolute left-0 right-0 top-full",
                            "mt-2 z-50",
                            "bg-card border border-border",
                            "rounded-xl shadow-lg",
                            "overflow-hidden"
                        )}
                    >

                        <ul
                            ref={listRef}
                            id={listId}
                            role="listbox"
                            aria-label={label || placeholder}
                            className={cn(
                                "overflow-y-auto p-1",
                                inlineOptions ? "max-h-36" : "max-h-60"
                            )}
                        >

                            {filteredOptions.map((option, index) => {

                                const isSelected =
                                    String(option.value) === String(value);

                                const isActive =
                                    index === activeIndex;

                                return (
                                    <li
                                        key={String(option.value)}
                                        id={`${listId}-option-${index}`}
                                        role="option"
                                        aria-selected={isSelected}
                                        aria-disabled={
                                            option.disabled || undefined
                                        }
                                        onMouseDown={event =>
                                            event.preventDefault()
                                        }
                                        onMouseEnter={() => {
                                            if (!option.disabled) {
                                                setActiveIndex(index);
                                            }
                                        }}
                                        onClick={() =>
                                            handleSelect(option)
                                        }
                                        className={cn(
                                            "flex items-center gap-2",
                                            "px-3 py-2 rounded-lg",
                                            "text-sm text-foreground",
                                            "transition-colors duration-150",

                                            option.disabled
                                                ? "opacity-40 cursor-not-allowed"
                                                : "cursor-pointer hover:bg-indigo-100",

                                            isActive &&
                                            !option.disabled &&
                                            "bg-indigo-100",

                                            isSelected &&
                                            "bg-indigo-50 text-indigo-700 font-medium"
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

                                        <span className="flex-1 break-words">
                                            {option.label}
                                        </span>

                                        {isSelected && (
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

                                {search
                                    ? 'No matching options'
                                    : 'No options available'}
                            </div>
                        )}

                    </div>
                )}

            </div>

            {/* Hidden Form Value */}
            {!disabled && name && (
                <input
                    type="hidden"
                    name={name}
                    value={value ?? ''}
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

        </div>
    );
};

export default FormCombobox;
