import { cn } from '@/lib/utils';

const PageHeader = ({
    title,
    description,
    className = "",
    titleClassName = "",
    descriptionClassName = "",
    centered = true,
    as: Heading = 'h1',
    descriptionWidth = 'max-w-2xl'
}) => {

    // Render nothing when no content is provided
    if (!title && !description) return null;

    return (
        <div
            className={cn(
                "mb-6 sm:mb-8 md:mb-10",
                centered ? "text-center" : "text-left",
                className
            )}
        >
            {/* Page Title */}
            {title && (
                <Heading
                    className={cn(
                        "text-xl sm:text-2xl md:text-3xl lg:text-4xl",
                        "font-bold text-foreground",
                        "tracking-[0.05em]",
                        "leading-tight md:leading-snug",
                        "break-words",
                        titleClassName
                    )}
                >
                    {title}
                </Heading>
            )}

            {/* Page Description */}
            {description && (
                <p
                    className={cn(
                        "text-sm sm:text-base md:text-lg",
                        "text-muted-foreground",
                        title && "mt-2 sm:mt-3",
                        descriptionWidth,
                        centered ? "mx-auto" : "mx-0",
                        "tracking-normal leading-relaxed",
                        "break-words",
                        descriptionClassName
                    )}
                >
                    {description}
                </p>
            )}
        </div>
    );
};

export default PageHeader;