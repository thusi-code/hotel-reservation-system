
import { cn } from '@/lib/utils';

const CardHeader = ({
    title,
    titleClassName = '',
    subtitle,
    subtitleClassName = '',
    align = 'center',
    className = '',
    decorativeLine = false,
    dotPattern = false,
    gradient = true,
    as: Heading = 'h2'
}) => {

    // ========================================
    // EMPTY CONTENT HANDLING
    // ========================================

    if (!title && !subtitle && !decorativeLine && !dotPattern) {
        return null;
    }

    // ========================================
    // ALIGNMENT CONFIGURATION
    // ========================================

    const alignClass = {
        center: 'text-center',
        left: 'text-left',
        right: 'text-right'
    }[align] || 'text-center';

    const justifyClass = {
        center: 'justify-center',
        left: 'justify-start',
        right: 'justify-end'
    }[align] || 'justify-center';

    // ========================================
    // COMPONENT UI
    // ========================================

    return (
        <div
            className={cn(
                "space-y-3",
                alignClass,
                className
            )}
        >

            {/* Decorative Line */}
            {decorativeLine && (
                <div
                    aria-hidden="true"
                    className={cn(
                        "flex",
                        justifyClass
                    )}
                >
                    <div
                        className={cn(
                            "w-12 h-0.5 rounded-full",
                            "bg-gradient-to-r",
                            "from-indigo-300",
                            "via-purple-300",
                            "to-pink-300"
                        )}
                    />
                </div>
            )}

            {/* Card Title */}
            {title && (
                <Heading
                    className={cn(
                        "text-xl md:text-2xl lg:text-3xl",
                        "font-bold tracking-tight",
                        "leading-tight break-words",
                        "text-foreground",

                        gradient && [
                            "bg-gradient-to-r",
                            "from-slate-800",
                            "via-indigo-700",
                            "to-slate-800",
                            "supports-[background-clip:text]:bg-clip-text",
                            "supports-[background-clip:text]:text-transparent"
                        ],

                        titleClassName
                    )}
                >
                    {title}
                </Heading>
            )}

            {/* Card Subtitle */}
            {subtitle && (
                <p
                    className={cn(
                        "text-sm font-light",
                        "text-muted-foreground",
                        "tracking-[0.1em] uppercase",
                        "leading-relaxed break-words",
                        subtitleClassName
                    )}
                >
                    {subtitle}
                </p>
            )}

            {/* Decorative Dot Pattern */}
            {dotPattern && (
                <div
                    aria-hidden="true"
                    className={cn(
                        "flex gap-2",
                        justifyClass
                    )}
                >
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-300/50" />

                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-400/60" />

                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-300/50" />
                </div>
            )}

        </div>
    );
};

export default CardHeader;
