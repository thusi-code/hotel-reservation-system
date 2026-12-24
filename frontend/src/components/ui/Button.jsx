import { cn } from '@/lib/utils';
import { Bars } from 'react-loader-spinner';

// LOADING SPINNER (size-aware, no extra padding)
const LoadingSpinner = ({ size, color }) => (
    <span className="flex items-center justify-center shrink-0">
        <Bars
            height={size}
            width={size}
            color={color}
            ariaLabel="bars-loading"
            visible={true}
        />
    </span>
);

const Button = ({
    children,
    text,
    variant = 'default',     // default, primary, secondary, ghost, danger, success, outline
    size = 'medium',         // small, medium, large, xl
    rounded = 'md',          // none, sm, md, lg, xl, 2xl, 3xl, full
    glow = false,            // Outer glow ring
    hover = true,            // Hover animation
    blur = 'none',           // none, sm, md, lg, xl, 2xl, 3xl
    border = true,           // Show border
    iconLeft = null,         // Icon on left
    iconRight = null,        // Icon on right
    loading = false,         // Loading state
    disabled = false,        // Disabled state
    fullWidth = false,       // Full width button
    onClick = null,
    type = 'button',         // button, submit, reset
    className = "",
    ...props
}) => {
    // SIZE MAPPING (responsive padding & text)
    const sizeStyles = {
        small: {
            padding: "px-3 py-1.5 sm:px-3 sm:py-1.5",
            text: "text-xs sm:text-sm",
            icon: "w-3.5 h-3.5",
            loader: "18"
        },
        medium: {
            padding: "px-4 py-2 sm:px-5 sm:py-2.5",
            text: "text-sm sm:text-base",
            icon: "w-4 h-4",
            loader: "26"
        },
        large: {
            padding: "px-5 py-2.5 sm:px-7 sm:py-3.5",
            text: "text-base sm:text-lg",
            icon: "w-5 h-5",
            loader: "34"
        },
        xl: {
            padding: "px-6 py-3 sm:px-9 sm:py-4",
            text: "text-lg sm:text-xl",
            icon: "w-6 h-6",
            loader: "42"
        }
    };

    // ROUNDED MAPPING
    const roundedStyles = {
        none: "rounded-none",
        sm: "rounded-sm",
        md: "rounded-md",
        lg: "rounded-lg",
        xl: "rounded-xl",
        "2xl": "rounded-2xl",
        "3xl": "rounded-3xl",
        full: "rounded-full"
    };

    // BLUR MAPPING
    const blurStyles = {
        none: "",
        sm: "backdrop-blur-sm",
        md: "backdrop-blur-md",
        lg: "backdrop-blur-lg",
        xl: "backdrop-blur-xl",
        "2xl": "backdrop-blur-2xl",
        "3xl": "backdrop-blur-3xl"
    };

    // VARIANT STYLES (with focus ring per variant)
    const variantStyles = {
        default: {
            base: "bg-white/90 text-gray-900 tracking-[0.1em]",
            border: "border-gray-200",
            hover: "hover:bg-white/95 hover:border-gray-300",
            shadow: "shadow-sm",
            focusRing: "focus:ring-indigo-500",
            loaderColor: "#6366f1"
        },
        primary: {
            base: "bg-gradient-to-br from-purple-600 via-blue-800 to-purple-600 text-white tracking-[0.1em]",
            border: "border-indigo-700",
            hover: "hover:from-indigo-700 hover:to-purple-700",
            shadow: "shadow-md shadow-indigo-500/20",
            focusRing: "focus:ring-indigo-500",
            loaderColor: "#ffffff"
        },
        secondary: {
            base: "bg-gray-800 text-white tracking-[0.1em]",
            border: "border-gray-700",
            hover: "hover:bg-gray-900",
            shadow: "shadow-sm",
            focusRing: "focus:ring-gray-700",
            loaderColor: "#ffffff"
        },
        ghost: {
            base: "bg-transparent text-gray-700 tracking-[0.1em]",
            border: "border-transparent",
            hover: "hover:bg-gray-100 hover:border-gray-200",
            shadow: "",
            focusRing: "focus:ring-gray-400",
            loaderColor: "#4b5563"
        },
        danger: {
            base: "bg-gradient-to-br from-red-500 via-red-600 to-red-500 text-white tracking-[0.1em]",
            border: "border-red-700",
            hover: "hover:from-red-600 hover:to-red-700",
            shadow: "shadow-md shadow-red-500/20",
            focusRing: "focus:ring-red-400",
            loaderColor: "#ffffff"
        },
        success: {
            base: "bg-gradient-to-r from-green-500 via-green-600 to-green-700 text-white tracking-[0.1em]",
            border: "border-green-700",
            hover: "hover:from-green-600 hover:to-green-800",
            shadow: "shadow-md shadow-green-500/20",
            focusRing: "focus:ring-green-400",
            loaderColor: "#ffffff"
        },
        outline: {
            base: "bg-transparent text-indigo-600 tracking-[0.1em]",
            border: "border-indigo-500",
            hover: "hover:bg-indigo-50",
            shadow: "",
            focusRing: "focus:ring-indigo-500",
            loaderColor: "#6366f1"
        }
    };

    // SELECT VARIANT (fallback to default)
    const variantStyle = variantStyles[variant] || variantStyles.default;

    // SELECT SIZE (fallback to medium)
    const sizeStyle = sizeStyles[size] || sizeStyles.medium;

    // GLOW EFFECT (rounded matches button shape)
    const glowRing = glow && !disabled && !loading && (
        <div
            aria-hidden="true"
            className={cn(
                "absolute -inset-0.5 blur-xl opacity-40 group-hover:opacity-70 transition duration-500 pointer-events-none",
                roundedStyles[rounded],
                variant === 'primary' && "bg-gradient-to-r from-indigo-300 via-purple-300 to-pink-300",
                variant === 'danger' && "bg-gradient-to-r from-red-300 via-rose-300 to-pink-300",
                variant === 'success' && "bg-gradient-to-r from-green-300 via-emerald-300 to-teal-300",
                variant === 'default' && "bg-gradient-to-r from-gray-300 via-indigo-200 to-gray-300",
                variant === 'outline' && "bg-gradient-to-r from-indigo-200 via-purple-200 to-pink-200"
            )}
        />
    );

    // HOVER EFFECTS
    const hoverEffects = hover && !disabled && !loading
        ? "transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:duration-75"
        : "";

    // DISABLED STATE
    const disabledStyles = disabled || loading
        ? "opacity-50 cursor-not-allowed pointer-events-none"
        : "cursor-pointer";

    // FULL WIDTH (responsive)
    const widthStyles = fullWidth ? "w-full sm:w-auto" : "";

    // BUTTON TEXT (children priority over text)
    const buttonText = children || text;

    // MAIN CLASSES
    const buttonClasses = cn(
        // Base
        "relative inline-flex items-center justify-center gap-2 font-medium",
        "focus:outline-none focus:ring-2 focus:ring-offset-2",
        variantStyle.focusRing,

        // Size
        sizeStyle.padding,
        sizeStyle.text,

        // Rounded
        roundedStyles[rounded],

        // Variant
        variantStyle.base,
        variantStyle.shadow,

        // Border
        border ? `border ${variantStyle.border}` : "border-none",

        // Blur
        blurStyles[blur],

        // Hover
        hoverEffects,

        // Disabled
        disabledStyles,

        // Width
        widthStyles,

        // Custom
        className
    );

    // RENDER
    return (
        <button
            type={type}
            onClick={disabled || loading ? undefined : onClick}
            disabled={disabled || loading}
            className={buttonClasses}
            {...props}
        >
            {/* Glow Ring */}
            {glowRing}

            {/* Left Icon */}
            {iconLeft && !loading && (
                <span className={cn("shrink-0 flex items-center justify-center relative z-10", sizeStyle.icon)}>
                    {iconLeft}
                </span>
            )}

            {/* Loading Spinner (text hidden while loading) */}
            {loading && <LoadingSpinner size={sizeStyle.loader} color={variantStyle.loaderColor} />}

            {/* Button Text (hidden while loading) */}
            {!loading && buttonText && (
                <span className="relative z-10">{buttonText}</span>
            )}

            {/* Right Icon */}
            {iconRight && !loading && (
                <span className={cn("shrink-0 flex items-center justify-center relative z-10", sizeStyle.icon)}>
                    {iconRight}
                </span>
            )}
        </button>
    );
};

export default Button;