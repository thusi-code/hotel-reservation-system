
import {
    useState,
    useEffect,
    useRef,
    useMemo,
    useSyncExternalStore
} from 'react';

import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

// NUMBER EXTRACTION HELPER

const extractNumber = (value) => {
    const fallback = {
        number: 0,
        prefix: '',
        suffix: '',
        isCurrency: false,
        isRating: false,
        isNumeric: false
    };

    if (value === undefined || value === null) {
        return fallback;
    }

    // Numeric value
    if (typeof value === 'number') {
        return Number.isFinite(value)
            ? {
                ...fallback,
                number: value,
                isNumeric: true
            }
            : fallback;
    }

    if (typeof value !== 'string') {
        return fallback;
    }

    const input = value.trim();

    if (!input) return fallback;

    let clean = input;
    let prefix = '';
    let suffix = '';
    let isCurrency = false;
    let isRating = false;

    // Currency (Rs. or LKR)
    if (/^(?:Rs\.?|LKR)\s*/i.test(input)) {
        clean = input.replace(/^(?:Rs\.?|LKR)\s*/i, '');
        prefix = 'Rs. ';
        isCurrency = true;
    }

    // Rating
    else if (input.endsWith('⭐')) {
        clean = input.replace(/⭐$/, '').trim();
        suffix = ' ⭐';
        isRating = true;
    }

    // Percentage
    else if (input.endsWith('%')) {
        clean = input.slice(0, -1).trim();
        suffix = '%';
    }

    // Remove number separators
    clean = clean.replace(/,/g, '').trim();

    // Validate numeric format
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(clean)) {
        return fallback;
    }

    const number = Number(clean);

    if (!Number.isFinite(number)) {
        return fallback;
    }

    return {
        number,
        prefix,
        suffix,
        isCurrency,
        isRating,
        isNumeric: true
    };
};

const reducedMotion = typeof window !== 'undefined'
    ? window.matchMedia?.('(prefers-reduced-motion: reduce)')
    : null;

function subscribeToMotion(callback) {
    reducedMotion?.addEventListener('change', callback);
    return () => reducedMotion?.removeEventListener('change', callback);
}

const prefersReducedMotion = () => reducedMotion?.matches ?? false;

// STAT CARD COMPONENT

const StatCard = ({
    icon: Icon,
    label = '',
    value,
    color = 'bg-purple-600',
    text = '',
    trend,
    trendLabel = '',
    className = '',
    onClick,
    animate = true,
    duration = 1000,
    locale = 'en-LK',
    decimals = null
}) => {

    // STATE AND REFERENCES
    
    const [isVisible, setIsVisible] = useState(false);

    const cardRef = useRef(null);
    const currentValueRef = useRef(0);

    // EXTRACT NUMERIC VALUE    

    const {
        number: targetNumber,
        prefix,
        suffix,
        isRating,
        isNumeric
    } = useMemo(() => extractNumber(value), [value]);

    const reduceMotion = useSyncExternalStore(
        subscribeToMotion, prefersReducedMotion, prefersReducedMotion
    );
    const canAnimate = animate && isNumeric && !reduceMotion &&
        Number.isFinite(duration) && duration > 0;
    const [animatedValue, setAnimatedValue] = useState(canAnimate ? 0 : targetNumber);
    const displayValue = canAnimate ? animatedValue : targetNumber;

    // Keep the starting point in sync when animation is re-enabled.
    if (!canAnimate && animatedValue !== targetNumber) {
        setAnimatedValue(targetNumber);
    }

    const observe = canAnimate && !isVisible && typeof IntersectionObserver !== 'undefined';

    useEffect(() => {
        if (!observe || !cardRef.current) return;

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setIsVisible(true);
                        observer.disconnect();
                    }
                });
            },
            {
                threshold: 0.1
            }
        );

        observer.observe(cardRef.current);

        return () => observer.disconnect();

    }, [observe]);

    // NUMBER COUNTING ANIMATION

    useEffect(() => {
        if (!canAnimate) {
            currentValueRef.current = targetNumber;
            return;
        }

        const startValue = currentValueRef.current;
        const endValue = targetNumber;
        if (observe || startValue === endValue) return;

        let startTime = null;
        let rafId;

        const tick = (timestamp) => {

            if (startTime === null) {
                startTime = timestamp;
            }

            const elapsed = timestamp - startTime;

            const progress = Math.min(
                elapsed / duration,
                1
            );

            // Ease-out animation
            const easeOutQuad =
                1 - Math.pow(1 - progress, 2);

            const animatedValue =
                startValue +
                (endValue - startValue) * easeOutQuad;

            const nextValue = progress === 1 ? endValue : animatedValue;
            currentValueRef.current = nextValue;
            setAnimatedValue(nextValue);

            if (progress < 1) {
                rafId = requestAnimationFrame(tick);
            }
        };

        rafId = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(rafId);

    }, [canAnimate, observe, targetNumber, duration]);

    // FORMAT DISPLAY VALUE    

    const formattedValue = useMemo(() => {

        // Non-numeric values
        if (!isNumeric) {

            if (
                value === null ||
                value === undefined ||
                (typeof value === 'string' &&
                    value.trim() === '') ||
                (typeof value === 'number' &&
                    !Number.isFinite(value))
            ) {
                return '—';
            }

            if (typeof value === 'boolean') {
                return value ? 'Yes' : 'No';
            }

            return typeof value === 'string'
                ? value
                : '—';
        }

        const currentValue = displayValue;

        // Decimal precision
        const defaultDecimals = isRating
            ? 1
            : Number.isInteger(targetNumber)
                ? 0
                : 2;

        const decimalPlaces =
            Number.isInteger(decimals) &&
            decimals >= 0 &&
            decimals <= 20
                ? decimals
                : defaultDecimals;

        const options = {
            minimumFractionDigits: decimalPlaces,
            maximumFractionDigits: decimalPlaces
        };

        let formattedNumber;

        try {
            formattedNumber =
                currentValue.toLocaleString(
                    locale,
                    options
                );
        } catch {
            formattedNumber =
                currentValue.toLocaleString(
                    'en-LK',
                    options
                );
        }

        return `${prefix}${formattedNumber}${suffix}`;

    }, [
        value,
        isNumeric,
        isRating,
        displayValue,
        targetNumber,
        decimals,
        locale,
        prefix,
        suffix
    ]);

    // TREND HANDLING    

    const { trendValue, isPositive } = useMemo(() => {

        if (trend === undefined || trend === null) {
            return {
                trendValue: null,
                isPositive: true
            };
        }

        const cleanTrend =
            typeof trend === 'string'
                ? trend.trim().replace(/%$/, '').trim()
                : trend;

        const numericTrend =
            typeof cleanTrend === 'number'
                ? cleanTrend
                : typeof cleanTrend === 'string' &&
                  cleanTrend !== ''
                    ? Number(cleanTrend)
                    : NaN;

        if (!Number.isFinite(numericTrend)) {
            return {
                trendValue: null,
                isPositive: true
            };
        }

        return {
            trendValue: Math.abs(numericTrend),
            isPositive: numericTrend >= 0
        };

    }, [trend]);

    // KEYBOARD ACCESSIBILITY

    const isClickable = typeof onClick === 'function';

    const handleKeyDown = (event) => {

        if (!isClickable) return;

        if (
            event.key === 'Enter' ||
            event.key === ' '
        ) {
            event.preventDefault();

            if (!event.repeat) {
                onClick(event);
            }
        }
    };
    
    // COMPONENT UI

    return (
        <div
            ref={cardRef}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            onClick={isClickable ? onClick : undefined}
            onKeyDown={
                isClickable ? handleKeyDown : undefined
            }
            className={cn(
                "bg-card rounded-2xl shadow-sm p-5",
                "transition-all duration-300",
                "hover:shadow-lg",
                "motion-safe:hover:scale-[1.02]",
                isClickable && [
                    "cursor-pointer",
                    "motion-safe:active:scale-[0.98]",
                    "focus-visible:outline-none",
                    "focus-visible:ring-2",
                    "focus-visible:ring-indigo-400",
                    "focus-visible:ring-offset-2"
                ],
                className
            )}
        >

            <div className="flex items-center gap-4">

                {/* Icon */}
                {Icon && (
                    <div
                        aria-hidden="true"
                        className={cn(
                            "w-12 h-12 rounded-2xl",
                            "flex items-center justify-center",
                            "shrink-0",
                            color
                        )}
                    >
                        <Icon
                            size={24}
                            className="text-white"
                        />
                    </div>
                )}

                {/* Card Content */}
                <div className="flex-1 min-w-0">

                    {/* Label */}
                    <p className="text-sm font-medium text-muted-foreground break-words">
                        {label}
                    </p>

                    {/* Value */}
                    <p className="text-2xl font-bold text-card-foreground break-words tabular-nums">
                        {formattedValue}
                    </p>

                    {/* Helper Text */}
                    {text && (
                        <p className="text-xs text-muted-foreground break-words">
                            {text}
                        </p>
                    )}

                    {/* Trend Indicator */}
                    {trendValue !== null && (
                        <div
                            className={cn(
                                "flex items-center gap-1",
                                "text-xs mt-1",
                                trendValue === 0
                                    ? "text-muted-foreground"
                                    : isPositive
                                        ? "text-success"
                                        : "text-destructive"
                            )}
                        >
                            {trendValue !== 0 && (
                                isPositive ? (
                                    <TrendingUp
                                        size={12}
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <TrendingDown
                                        size={12}
                                        aria-hidden="true"
                                    />
                                )
                            )}

                            <span>
                                {trendValue === 0
                                    ? ''
                                    : isPositive
                                        ? '+'
                                        : '-'}

                                {trendValue}%

                                {trendLabel
                                    ? ` ${trendLabel}`
                                    : ''}
                            </span>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};

export default StatCard;