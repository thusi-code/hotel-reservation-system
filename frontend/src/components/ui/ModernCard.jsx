import { cn } from '@/lib/utils';

const ModernCard = ({
    children,            // Content inside
    className = "",      // Custom classes
    variant = "default", // default, gradient, minimal
    glow = true,         // Outer glow ring
    hover = true,        // Hover effect
    padding = "large",   // none, small, medium, large
    rounded = "3xl",     // none, sm, md, lg, xl, 2xl, 3xl, full
    shadow = "xl",       // none, md, lg, xl, 2xl
    border = true,       // Show border
    accentTop = false,   // Top right accent circle
    accentBottom = false // Bottom left accent circle
}) => {

    // Padding mapping (responsive)
    const paddingMap = {
        none: "p-0",
        small: "p-3 sm:p-4",
        medium: "p-4 sm:p-6 md:p-8",
        large: "p-5 sm:p-8 md:p-10 lg:p-12"
    };

    // Rounded mapping
    const roundedMap = {
        none: "rounded-none",
        sm: "rounded-sm",
        md: "rounded-md",
        lg: "rounded-lg",
        xl: "rounded-xl",
        "2xl": "rounded-2xl",
        "3xl": "rounded-3xl",
        full: "rounded-full"
    };

    // Shadow mapping
    const shadowMap = {
        none: "shadow-none",
        md: "shadow-md",
        lg: "shadow-lg",
        xl: "shadow-xl",
        "2xl": "shadow-2xl"
    };

    // Variant styles
    const variantStyles = {
        default: {
            bg: "bg-white/90 backdrop-blur-sm",
            border: "border-black/10",
            shadow: "shadow-indigo-100/50"
        },
        gradient: {
            bg: "bg-gradient-to-br from-white/90 to-indigo-50/50 backdrop-blur-sm",
            border: "border-white/70",
            shadow: "shadow-purple-100/50"
        },
        minimal: {
            bg: "bg-white/95 backdrop-blur-sm",
            border: "border-gray-100/80",
            shadow: "shadow-gray-100/50"
        }
    };

    // Safe fallbacks
    const variantStyle = variantStyles[variant] || variantStyles.default;
    const roundedClass = roundedMap[rounded] || roundedMap["3xl"];
    const shadowClass = shadowMap[shadow] || shadowMap.xl;
    const paddingClass = paddingMap[padding] || paddingMap.large;

    // Glow ring (rounded matches card shape, pointer-events-none, respects hover)
    const glowRing = glow && (
        <div
            aria-hidden="true"
            className={cn(
                "absolute -inset-0.5 bg-gradient-to-r from-indigo-200 via-purple-200 to-pink-200 blur-xl opacity-40 transition duration-500 pointer-events-none",
                roundedClass,
                hover && "group-hover:opacity-70"
            )}
        />
    );

    // Accent circles (sized relative to padding so they don't overlap content)
    const accentSize = padding === "small" ? "w-12 h-12" : padding === "none" ? "w-10 h-10" : "w-16 h-16 sm:w-20 sm:h-20";

    const topAccent = accentTop && (
        <div
            aria-hidden="true"
            className={cn(
                "absolute top-5 left-5 bg-gradient-to-br from-indigo-400/40 to-transparent rounded-full blur-xl pointer-events-none",
                accentSize
            )}
        />
    );

    const bottomAccent = accentBottom && (
        <div
            aria-hidden="true"
            className={cn(
                "absolute bottom-5 right-5 bg-gradient-to-tr from-rose-200/30 to-transparent rounded-full blur-lg pointer-events-none",
                accentSize
            )}
        />
    );

    // Hover effects (single source of truth — no duplicate transition)
    const hoverStyles = hover
        ? "transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-200/30 hover:-translate-y-1"
        : "";

    // Shadow: if shadow="none", skip color shadow too
    const shadowStyles = shadow === "none"
        ? "shadow-none"
        : cn(shadowClass, variantStyle.shadow);

    return (
        <div className={cn("relative group", className)}>
            {/* Outer glow ring */}
            {glowRing}

            {/* Card Body */}
            <div
                className={cn(
                    "relative overflow-hidden",
                    variantStyle.bg,
                    roundedClass,
                    shadowStyles,
                    border && "border",
                    border && variantStyle.border,
                    paddingClass,
                    hoverStyles
                )}
            >
                {/* Decorative accents */}
                {topAccent}
                {bottomAccent}

                {/* Content (relative so it sits above accents) */}
                <div className="relative z-10">
                    {children}
                </div>
            </div>
        </div>
    );
};

export default ModernCard;