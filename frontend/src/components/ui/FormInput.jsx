
import { useState, useId } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

// ========================================
// PASSWORD STRENGTH HELPER
// ========================================

const calculateStrength = (password) => {

    if (!password) {
        return {
            level: 0,
            text: '',
            color: '',
            barColor: '',
            barWidth: '0%'
        };
    }

    const checks = {
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        lowercase: /[a-z]/.test(password),
        number: /[0-9]/.test(password),
        special: /[^A-Za-z0-9\s]/.test(password)
    };

    const score = Object.values(checks)
        .filter(Boolean).length;

    if (!checks.length || score <= 2) {
        return {
            level: 1,
            text: 'Weak',
            color: 'text-red-500',
            barColor: 'bg-red-500',
            barWidth: '25%'
        };
    }

    if (score === 3) {
        return {
            level: 2,
            text: 'Fair',
            color: 'text-orange-500',
            barColor: 'bg-orange-500',
            barWidth: '50%'
        };
    }

    if (score === 4) {
        return {
            level: 3,
            text: 'Good',
            color: 'text-yellow-600',
            barColor: 'bg-yellow-500',
            barWidth: '75%'
        };
    }

    return {
        level: 4,
        text: 'Strong',
        color: 'text-success',
        barColor: 'bg-success',
        barWidth: '100%'
    };
};

// ========================================
// FORM INPUT COMPONENT
// ========================================

const FormInput = ({
    id,
    label,
    name,
    type = 'text',
    placeholder,
    value = '',
    onChange,
    onBlur,
    onKeyDown,
    error,
    required = false,
    disabled = false,
    readOnly = false,
    icon: Icon,
    className = '',
    inputClassName = '',
    labelClassName = '',
    showStrength = false,
    helperText = '',
    autoComplete,
    ...props
}) => {

    // ========================================
    // STATE AND IDENTIFIERS
    // ========================================

    const [showPassword, setShowPassword] =
        useState(false);

    const autoId = useId();

    const inputId = id ?? autoId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;
    const strengthId = `${inputId}-strength`;

    const inputValue = value ?? '';

    const isPassword = type === 'password';

    const inputType = isPassword && showPassword
        ? 'text'
        : type;

    const hasError = Boolean(error);

    // ========================================
    // PASSWORD STRENGTH
    // ========================================

    const strength = calculateStrength(
        isPassword && showStrength
            ? String(inputValue)
            : ''
    );

    const hasStrength =
        isPassword &&
        showStrength &&
        strength.level > 0;

    // ========================================
    // ACCESSIBILITY
    // ========================================

    const describedBy = [
        props['aria-describedby'],
        hasError ? errorId : null,
        helperText ? helperId : null,
        hasStrength ? strengthId : null
    ].filter(Boolean).join(' ') || undefined;

    // ========================================
    // COMPONENT UI
    // ========================================

    return (
        <div className={cn("mb-4", className)}>

            {/* Input Label */}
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

            {/* Input Container */}
            <div className="relative">

                <input
                    {...props}
                    id={inputId}
                    name={name}
                    type={inputType}
                    placeholder={placeholder}
                    value={inputValue}
                    onChange={onChange}
                    onBlur={onBlur}
                    onKeyDown={onKeyDown}
                    required={required}
                    disabled={disabled}
                    readOnly={readOnly}
                    autoComplete={autoComplete}
                    aria-invalid={hasError || undefined}
                    aria-describedby={describedBy}
                    className={cn(
                        "h-11 w-full px-4",
                        "bg-card text-foreground",
                        "rounded-2xl border border-input",
                        "text-sm outline-none",
                        "transition-all duration-200",
                        "placeholder:text-gray-400",
                        "placeholder:text-sm",

                        // Focus styling
                        "focus:border-blue-400",
                        "focus:ring-2 focus:ring-blue-100",

                        // Disabled styling
                        "disabled:cursor-not-allowed",
                        "disabled:opacity-60",
                        "disabled:bg-muted",

                        // Read-only styling
                        readOnly && "bg-muted/50",

                        // Custom styling
                        inputClassName,

                        // Password icon spacing
                        isPassword && "pr-12",

                        // Error styling
                        hasError && [
                            "border-destructive",
                            "ring-1 ring-destructive",
                            "focus:border-destructive",
                            "focus:ring-2",
                            "focus:ring-destructive/20"
                        ]
                    )}
                />

                {/* Password Visibility Toggle */}
                {isPassword && (
                    <button
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                            setShowPassword(previous => !previous)
                        }
                        aria-label={
                            showPassword
                                ? 'Hide password'
                                : 'Show password'
                        }
                        aria-controls={inputId}
                        className={cn(
                            "absolute right-3 top-1/2",
                            "-translate-y-1/2",
                            "p-1 rounded",
                            "text-muted-foreground",
                            "hover:text-foreground",
                            "transition-colors",
                            "focus-visible:outline-none",
                            "focus-visible:ring-2",
                            "focus-visible:ring-blue-200",
                            "disabled:opacity-50",
                            "disabled:cursor-not-allowed"
                        )}
                    >
                        {showPassword ? (
                            <EyeOff
                                className="w-4 h-4"
                                aria-hidden="true"
                            />
                        ) : (
                            <Eye
                                className="w-4 h-4"
                                aria-hidden="true"
                            />
                        )}
                    </button>
                )}

            </div>

            {/* Password Strength Indicator */}
            {hasStrength && (
                <div className="mt-2 space-y-1">

                    <div
                        id={strengthId}
                        aria-live="polite"
                        className="flex items-center justify-between"
                    >
                        <span className="text-xs text-muted-foreground">
                            Password strength
                        </span>

                        <span
                            className={cn(
                                "text-xs font-medium",
                                strength.color
                            )}
                        >
                            {strength.text}
                        </span>
                    </div>

                    <div
                        role="progressbar"
                        aria-label="Password strength"
                        aria-valuemin={0}
                        aria-valuemax={4}
                        aria-valuenow={strength.level}
                        aria-valuetext={strength.text}
                        className={cn(
                            "w-full h-1.5 bg-muted",
                            "rounded-full overflow-hidden"
                        )}
                    >
                        <div
                            className={cn(
                                "h-full rounded-full",
                                "motion-safe:transition-all",
                                "motion-safe:duration-500",
                                strength.barColor
                            )}
                            style={{
                                width: strength.barWidth
                            }}
                        />
                    </div>

                </div>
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

            {/* Validation Error */}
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

export default FormInput;
