import { formatWith, toNumber } from './chartUtils.mjs';

export function SeriesTooltip({ active, payload, label, series, formatter, locale = 'en-LK' }) {
    if (!active || !payload?.length) return null;
    const items = payload.filter(item => toNumber(item.value) !== null);
    if (!items.length) return null;
    return (
        <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-lg border border-gray-200 p-3 min-w-[150px]">
            {label != null && <p className="text-xs font-medium text-gray-500 mb-2 border-b border-gray-100 pb-1">{label}</p>}
            {items.map((item, index) => {
                const config = series.find(s => s.field === item.dataKey);
                return (
                    <div key={index} className="flex justify-between items-center gap-4 text-sm py-0.5">
                        <span className="text-gray-600">{config?.name ?? item.name}:</span>
                        <span className="font-bold" style={{ color: config?.color || item.color }}>
                            {formatWith(config?.formatter ?? formatter, toNumber(item.value), locale, config?.key, item)}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}
