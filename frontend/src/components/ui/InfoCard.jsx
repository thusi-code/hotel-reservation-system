import { cn } from '@/lib/utils';
import ModernCard from './ModernCard';

const InfoCard = ({
    label = "",
    value,
    text = "",
    className = "",
    valueClassName = "",
    capitalize = false,
    hover = false,
    glow = true,
    align = "center"
}) => {

    // Empty value handling
    const isEmpty =
        value === null ||
        value === undefined ||
        (typeof value === 'string' && value.trim() === '') ||
        (typeof value === 'number' && Number.isNaN(value));

    // Display value
    const displayValue = isEmpty
        ? 'Not specified'
        : typeof value === 'boolean'
            ? (value ? 'Yes' : 'No')
            : value;

    // Alignment mapping
    const alignClass = {
        center: "text-center",
        left: "text-left",
        right: "text-right"
    }[align] || "text-center";

    return (
        <ModernCard
            variant="default"
            padding="small"
            rounded="2xl"
            hover={hover}
            glow={glow}
            className={cn(alignClass, className)}
        >
            {/* Label */}
            {label && (
                <p className="text-sm text-muted-foreground break-words">
                    {label}
                </p>
            )}

            {/* Value */}
            <p
                className={cn(
                    "mt-1 text-lg font-semibold break-words",
                    capitalize && "capitalize",
                    isEmpty && "text-gray-400 italic",
                    valueClassName
                )}
            >
                {displayValue}
            </p>

            {/* Helper text */}
            {text && (
                <p className="mt-1 text-xs text-muted-foreground break-words">
                    {text}
                </p>
            )}
        </ModernCard>
    );
};

export default InfoCard;