import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import ChartWrapper from './ChartWrapper';
import AreaChartComponent from './AreaChartComponent';
import { SeriesTooltip } from './ChartSupport';
import { tickStyle, legendStyle, axisLabel, palette, normalizeSeries, formatWith, getAxisGroups } from './chartUtils.mjs';

const LineChartComponent = ({
    data, title, subtitle, xAxisKey = 'label', lines = [], height = 300,
    area = true, curve = "monotone", allowDecimals = true, className = '', compact = false, headerRight, loading = false, empty = false,
    emptyMessage = 'No data available', tooltipFormatter = null,
    colors = ['#8B5CF6', '#EC4899', '#3B82F6'], leftAxisLabel,
    rightAxisLabel, leftAxisFormatter, rightAxisFormatter,
    leftAxisDomain = ['auto', 'auto'], rightAxisDomain = ['auto', 'auto'],
    showLegend = true, showTooltip = true, locale = 'en-LK', animate = false, loadingMessage
}) => {
    const shared = { data, title, subtitle, xAxisKey, height, className,
        headerRight, loading, empty, emptyMessage, tooltipFormatter, colors,
        leftAxisLabel, rightAxisLabel, leftAxisFormatter, rightAxisFormatter,
        leftAxisDomain, rightAxisDomain, showLegend, showTooltip, locale, animate, loadingMessage };
    // Keep the original area=true default; delegate rather than duplicate.
    if (area) return <AreaChartComponent {...shared} areas={lines} />;

    const { series, rows, hasData } = normalizeSeries(data, lines, xAxisKey, palette(colors));

    return (
        <ChartWrapper {...{ compact, title, subtitle, className, headerRight, loading, emptyMessage, height, loadingMessage }}
            empty={empty || !hasData}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="category" tick={tickStyle} />
                    {getAxisGroups(series).map(axis => (
                        <YAxis allowDecimals={allowDecimals} key={axis} yAxisId={axis} orientation={axis} tick={tickStyle}
                            width={(axis === 'left' ? leftAxisLabel : rightAxisLabel) ? 78 : 60}
                            domain={axis === 'left' ? leftAxisDomain : rightAxisDomain}
                            tickFormatter={v => formatWith(axis === 'left' ? leftAxisFormatter : rightAxisFormatter, v, locale)}
                            label={axisLabel(axis === 'left' ? leftAxisLabel : rightAxisLabel,
                                axis === 'left' ? -90 : 90, axis === 'left' ? 'insideLeft' : 'insideRight')} />
                    ))}
                    {showTooltip && <Tooltip content={<SeriesTooltip series={series} formatter={tooltipFormatter} locale={locale} />} />}
                    {showLegend && <Legend wrapperStyle={legendStyle} />}
                    {series.map(s => (
                        <Line key={s.field} type={curve} dataKey={s.field} name={s.name}
                            yAxisId={s.yAxisId} stroke={s.color} strokeWidth={2}
                            connectNulls={false} isAnimationActive={animate} />
                    ))}
                </LineChart>
            </ResponsiveContainer>
        </ChartWrapper>
    );
};
export default LineChartComponent;
