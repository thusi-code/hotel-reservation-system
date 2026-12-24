import { useId } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import ChartWrapper from './ChartWrapper';
import { SeriesTooltip } from './ChartSupport';
import { tickStyle, legendStyle, axisLabel, palette, normalizeSeries, formatWith, gradientId, getAxisGroups } from './chartUtils.mjs';

const AreaChartComponent = ({
    data, title, subtitle, xAxisKey = 'label', areas = [], height = 300,
    className = '', headerRight, loading = false, empty = false,
    emptyMessage = 'No data available', tooltipFormatter = null,
    colors = ['#8B5CF6', '#EC4899'], leftAxisLabel, rightAxisLabel,
    leftAxisKey, rightAxisKey, leftAxisFormatter, rightAxisFormatter,
    leftAxisDomain = ['auto', 'auto'], rightAxisDomain = ['auto', 'auto'],
    showLegend = true, showTooltip = true, locale = 'en-LK',
    animate = false, loadingMessage
}) => {
    const id = useId();
    const configs = Array.isArray(areas) && areas.length ? areas
        : [leftAxisKey && { key: leftAxisKey, yAxisId: 'left' },
            rightAxisKey && { key: rightAxisKey, yAxisId: 'right' }].filter(Boolean);
    const { rows, series, hasData } = normalizeSeries(data, configs, xAxisKey, palette(colors));
    const axes = getAxisGroups(series);

    return (
        <ChartWrapper {...{ title, subtitle, className, headerRight, loading, emptyMessage, height, loadingMessage }}
            empty={empty || !hasData}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                    <defs>
                        {series.map((s, i) => (
                            <linearGradient key={s.field} id={gradientId(id, i)} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={s.color} stopOpacity={0.3} />
                                <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                            </linearGradient>
                        ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="category" tick={tickStyle} />
                    {axes.map(axis => (
                        <YAxis key={axis} yAxisId={axis} orientation={axis}
                            tick={tickStyle} width={(axis === 'left' ? leftAxisLabel : rightAxisLabel) ? 78 : 60}
                            domain={axis === 'left' ? leftAxisDomain : rightAxisDomain}
                            tickFormatter={v => formatWith(axis === 'left' ? leftAxisFormatter : rightAxisFormatter, v, locale)}
                            label={axisLabel(axis === 'left' ? leftAxisLabel : rightAxisLabel,
                                axis === 'left' ? -90 : 90, axis === 'left' ? 'insideLeft' : 'insideRight')} />
                    ))}
                    {showTooltip && <Tooltip content={<SeriesTooltip series={series} formatter={tooltipFormatter} locale={locale} />} />}
                    {showLegend && <Legend wrapperStyle={legendStyle} />}
                    {series.map((s, i) => (
                        <Area key={s.field} type="monotone" dataKey={s.field} name={s.name}
                            yAxisId={s.yAxisId} stroke={s.color} strokeWidth={3}
                            fill={`url(#${gradientId(id, i)})`} fillOpacity={1}
                            activeDot={{ r: 6 }} dot={false} connectNulls={false}
                            isAnimationActive={animate} />
                    ))}
                </AreaChart>
            </ResponsiveContainer>
        </ChartWrapper>
    );
};
export default AreaChartComponent;
