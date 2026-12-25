import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import ChartWrapper from './ChartWrapper';
import { SeriesTooltip } from './ChartSupport';
import { tickStyle, legendStyle, axisLabel, palette, normalizeSeries, formatWith, getAxisGroups } from './chartUtils.mjs';

const BarChartComponent = ({
    data, title, subtitle, xAxisKey = 'month', bars = [], height = 300,
    className = '', compact = false, headerRight, loading = false, empty = false,
    emptyMessage = 'No data available', tooltipFormatter = null,
    colors = ['#8B5CF6', '#EC4899', '#F59E0B'], layout = 'horizontal',
    leftAxisLabel, rightAxisLabel, leftAxisFormatter, rightAxisFormatter,
    leftAxisKeys = [], rightAxisKeys = [], leftAxisDomain = [0, 'auto'],
    rightAxisDomain = [0, 'auto'], showLegend = true, showTooltip = true,
    locale = 'en-LK', animate = false, barSize = 40, allowDecimals = true, categoryAxisWidth = 100, loadingMessage
}) => {
    const left = Array.isArray(leftAxisKeys) ? leftAxisKeys : [];
    const right = Array.isArray(rightAxisKeys) ? rightAxisKeys : [];
    const configs = Array.isArray(bars) && bars.length ? bars :
        [...left.map(key => ({ key, yAxisId: 'left' })), ...right.map(key => ({ key, yAxisId: 'right' }))];
    const { rows, series, hasData } = normalizeSeries(data, configs, xAxisKey, palette(colors), right);
    const axes = getAxisGroups(series);
    const vertical = layout === 'vertical'; // Recharts vertical layout = horizontal bars.
    const axisFormat = axis => v => formatWith(axis === 'left' ? leftAxisFormatter : rightAxisFormatter, v, locale);
    const axisTitle = axis => axis === 'left' ? leftAxisLabel : rightAxisLabel;
    const domain = axis => {
        const requested = axis === 'left' ? leftAxisDomain : rightAxisDomain;
        // Include negative values without sacrificing a zero baseline.
        const hasNegative = rows.some(row => series.some(s => s.yAxisId === axis && row[s.field] < 0));
        return hasNegative && requested?.[0] === 0
            ? [(dataMin) => Math.min(0, dataMin), requested[1] === 'auto' ? (dataMax) => Math.max(0, dataMax) : requested[1]]
            : requested;
    };

    return (
        <ChartWrapper {...{ compact, title, subtitle, className, headerRight, loading, emptyMessage, height, loadingMessage }}
            empty={empty || !hasData}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={rows} layout={vertical ? 'vertical' : 'horizontal'}
                    barSize={barSize} barCategoryGap={compact ? "20%" : 20} margin={{ top: 12, right: 12, bottom: 12, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    {vertical ? (
                        <>
                            <YAxis yAxisId={0} type="category" dataKey="category" tick={tickStyle} width={categoryAxisWidth} />
                            {axes.map(axis => <XAxis key={axis} xAxisId={axis} type="number"
                                orientation={axis === 'left' ? 'bottom' : 'top'} tick={tickStyle}
                                domain={domain(axis)} tickFormatter={axisFormat(axis)}
                                height={axisTitle(axis) ? 44 : 30}
                                label={axisLabel(axisTitle(axis), 0, axis === 'left' ? 'insideBottom' : 'insideTop')} />)}
                        </>
                    ) : (
                        <>
                            <XAxis xAxisId={0} type="category" dataKey="category" tick={tickStyle} />
                            {axes.map(axis => <YAxis allowDecimals={allowDecimals} key={axis} yAxisId={axis} type="number" orientation={axis}
                                tick={tickStyle} domain={domain(axis)} tickFormatter={axisFormat(axis)}
                                width={axisTitle(axis) ? 78 : 60}
                                label={axisLabel(axisTitle(axis), axis === 'left' ? -90 : 90,
                                    axis === 'left' ? 'insideLeft' : 'insideRight')} />)}
                        </>
                    )}
                    {showTooltip && <Tooltip content={<SeriesTooltip series={series} formatter={tooltipFormatter} locale={locale} />} />}
                    {showLegend && <Legend iconType="circle" wrapperStyle={legendStyle} />}
                    {series.map(s => (
                        <Bar key={s.field} dataKey={s.field} name={s.name} fill={s.color}
                            xAxisId={vertical ? s.yAxisId : 0}
                            yAxisId={vertical ? 0 : s.yAxisId}
                            radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]}
                            isAnimationActive={animate} />
                    ))}
                </BarChart>
            </ResponsiveContainer>
        </ChartWrapper>
    );
};
export default BarChartComponent;
