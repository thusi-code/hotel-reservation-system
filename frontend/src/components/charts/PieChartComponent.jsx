import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import ChartWrapper from './ChartWrapper';
import { legendStyle, palette, normalizePie, formatWith, formatNumber } from './chartUtils.mjs';

const PIE_COLORS = ['#F59E0B', '#3B82F6', '#10B981', '#EF4444', '#8B5CF6', '#EC4899'];

const CustomTooltip = ({ active, payload, total, totalLabel, formatter, locale }) => {
    const item = payload?.[0]?.payload;
    if (!active || !item || !Number.isFinite(total) || total <= 0) return null;
    return (
        <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-lg border border-gray-200 p-3 min-w-[150px]">
            <p className="font-medium text-gray-800">{item.name}</p>
            <p className="text-lg font-bold" style={{ color: item.color }}>
                {formatWith(formatter, item.value, locale, item.name, item)}
            </p>
            <p className="text-xs text-gray-500">{(item.value / total * 100).toFixed(1)}% of {totalLabel}</p>
        </div>
    );
};

const PieChartComponent = ({
    data, title, subtitle, innerRadius = 60, outerRadius = 90, height = 300,
    className = '', compact = false, headerRight, loading = false, empty = false,
    emptyMessage = 'No data available', showLegend = true, showTooltip = true,
    labelFormat = null, colors = PIE_COLORS, currency = false,
    centerTotal = false, footer, totalLabel = 'Total', isTotal = true, nameKey = 'name', valueKey = 'value',
    locale = 'en-LK', currencyCode = 'LKR', tooltipFormatter, animate = false,
    loadingMessage
}) => {
    const rows = normalizePie(data, nameKey, valueKey, palette(colors, PIE_COLORS));
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    const hasData = Number.isFinite(total) && total > 0;
    const positiveRows = rows.filter(row => row.value > 0);
    const formatValue = value => {
        if (!currency) return formatNumber(value, locale);
        try { return new Intl.NumberFormat(locale, {
            style: 'currency', currency: currencyCode, maximumFractionDigits: 2
        }).format(value); }
        catch { return formatNumber(value, locale); }
    };

    const renderLabel = entry => {
        const percent = (entry.percent * 100).toFixed(0) + '%';
        if (typeof labelFormat === 'function') return labelFormat(entry);
        if (labelFormat === 'percentage') return percent;
        if (labelFormat === 'name') return entry.name;
        if (labelFormat === 'both') return `${entry.name}: ${percent}`;
        return null;
    };

    const totalBadge = isTotal && !loading && !empty && hasData ? (
        <div className="text-right">
            <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{totalLabel}</p>
            <p className="text-base font-bold text-foreground leading-tight">{formatValue(total)}</p>
        </div>
    ) : null;

    return (
        <ChartWrapper {...{ compact, footer, title, subtitle, className, loading, emptyMessage, height, loadingMessage }}
            headerRight={headerRight ?? totalBadge} empty={empty || !hasData}>
            {centerTotal && <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
                <strong className="text-2xl">{formatValue(total)}</strong>
                <span className="text-xs text-muted-foreground">{totalLabel}</span>
            </div>}
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart margin={{ top: 12, right: 16, bottom: 8, left: 16 }}>
                    <Pie data={positiveRows} dataKey="value" nameKey="name" cx="50%" cy="50%"
                        innerRadius={innerRadius} outerRadius={outerRadius} cornerRadius={5}
                        paddingAngle={positiveRows.length > 1 ? 2 : 0}
                        label={labelFormat ? renderLabel : false}
                        labelLine={labelFormat ? { stroke: '#9ca3af', strokeWidth: 1 } : false}
                        isAnimationActive={animate}>
                        {positiveRows.map((entry, index) => (
                            <Cell key={index} fill={entry.color} stroke="white" strokeWidth={2} />
                        ))}
                    </Pie>
                    {showTooltip && <Tooltip content={<CustomTooltip
                        total={total} totalLabel={totalLabel} locale={locale}
                        formatter={tooltipFormatter ?? formatValue} />} />}
                    {showLegend && <Legend iconType="circle" iconSize={8} wrapperStyle={legendStyle} />}
                </PieChart>
            </ResponsiveContainer>
        </ChartWrapper>
    );
};
export default PieChartComponent;
