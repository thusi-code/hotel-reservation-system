import { cn } from '@/lib/utils';
import ModernCard from '@/components/ui/ModernCard';

const ChartWrapper = ({
    title, subtitle, children, compact = false, footer, className = '', headerRight,
    loading = false, empty = false, emptyMessage = 'No data available',
    height = 300, loadingMessage = 'Loading chart...'
}) => {
    const safeHeight = typeof height === 'number' && Number.isFinite(height) && height > 0
        ? height : 300;

    return (
        <ModernCard padding={compact ? "small" : "medium"} rounded="xl" glow={!compact} hover={!compact}
            shadow={compact ? "none" : "xl"} className={cn('min-w-0', compact && "[&>div]:h-full", className)}>
            {(title || subtitle || headerRight) && (
                <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
                    <div className="min-w-0">
                        {title && <h3 className="font-semibold text-foreground break-words">{title}</h3>}
                        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
                    </div>
                    {headerRight && <div className="flex items-center gap-2">{headerRight}</div>}
                </div>
            )}
            <div style={{ height: safeHeight }} className="relative w-full min-w-0" aria-busy={loading}>
                {loading ? (
                    <div role="status" className="h-full flex flex-col items-center justify-center gap-3">
                        <div aria-hidden="true" className="motion-safe:animate-pulse flex flex-col items-center gap-3">
                            <div className="w-12 h-12 rounded-full bg-gray-200" />
                            <div className="h-4 w-32 bg-gray-200 rounded" />
                        </div>
                        <p className="text-sm text-muted-foreground">{loadingMessage}</p>
                    </div>
                ) : empty ? (
                    <div role="status" className="h-full flex items-center justify-center text-center text-muted-foreground">
                        <p className="text-sm">{emptyMessage}</p>
                    </div>
                ) : children}
            </div>
            {footer}
        </ModernCard>
    );
};
export default ChartWrapper;
