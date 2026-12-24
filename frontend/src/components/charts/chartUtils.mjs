export const tickStyle = { fontSize: 11, fill: '#6B7280' };
export const legendStyle = { fontSize: '12px', paddingTop: '8px' };
export const axisLabel = (value, angle, position) => value
    ? { value, angle, position, style: { fontSize: 11, fill: '#6B7280', fontWeight: 500 } }
    : undefined;

// Shared, framework-independent data normalization and formatting.
export const DEFAULT_COLORS = ['#8B5CF6', '#EC4899', '#3B82F6', '#F59E0B'];

export function toNumber(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value !== 'string') return null;
    const text = value.trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) &&
        !/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(text)) return null;
    const number = Number(text.replace(/,/g, ''));
    return Number.isFinite(number) ? number : null;
}

export const asRows = (data) => Array.isArray(data)
    ? data.filter(row => row && typeof row === 'object' && !Array.isArray(row))
    : [];

export function palette(colors, fallback = DEFAULT_COLORS) {
    const valid = Array.isArray(colors) ? colors.filter(c => typeof c === 'string' && c.trim()) : [];
    return valid.length ? valid : fallback;
}

export function formatNumber(value, locale = 'en-LK') {
    const n = toNumber(value);
    if (n === null) return '—';
    try { return n.toLocaleString(locale, { maximumFractionDigits: 6 }); }
    catch { return n.toLocaleString('en-LK', { maximumFractionDigits: 6 }); }
}

export function formatWith(formatter, value, locale, ...args) {
    if (typeof formatter === 'function') {
        const result = formatter(value, ...args);
        if (result != null) return result;
    }
    return formatNumber(value, locale);
}

export const readKey = (row, key) => Object.hasOwn(row, key)
    ? row[key] : key.split('.').reduce((acc, part) => acc?.[part], row);

export function normalizeSeries(data, configs, categoryKey, colors, rightKeys = []) {
    const rows = asRows(data);
    const chosen = Array.isArray(configs) && configs.length
        ? configs
        : [...new Set(rows.flatMap(Object.keys))]
            .filter(key => key !== categoryKey &&
                rows.some(row => toNumber(readKey(row, key)) !== null))
            .map(key => ({ key }));
    const seen = new Set();
    const series = chosen.filter(s => s && typeof s.key === 'string' && s.key &&
        s.key !== categoryKey && !seen.has(s.key) && seen.add(s.key))
        .map((s, i) => ({
            ...s,
            name: s.name ?? s.key,
            color: s.color || colors[i % colors.length],
            yAxisId: (s.yAxisId ?? (rightKeys.includes(s.key) ? 'right' : 'left')) === 'right'
                ? 'right' : 'left',
            // Safe internal field avoids dotted keys and collisions with original objects.
            field: 'series_' + i
        }));
    const normalized = rows.map((row, index) => ({
        category: String(readKey(row, categoryKey) ?? index + 1),
        ...Object.fromEntries(series.map(s => [s.field, toNumber(readKey(row, s.key))]))
    }));
    return {
        series,
        rows: normalized,
        hasData: normalized.some(row => series.some(s => row[s.field] !== null))
    };
}

export function normalizePie(data, nameKey, valueKey, colors) {
    return asRows(data).flatMap((row, index) => {
        const value = toNumber(readKey(row, valueKey));
        if (value === null || value < 0) return [];
        return [{ name: String(readKey(row, nameKey) ?? `Item ${index + 1}`),
            value, color: row.color || colors[index % colors.length] }];
    });
}

export function gradientId(id, index) {
    // Encode every code point instead of stripping punctuation, which can cause collisions.
    return 'chart-' + Array.from(id, char => char.codePointAt(0).toString(16)).join('-') + '-' + index;
}

export function getAxisGroups(series) {
    return ['left', 'right'].filter(axis => series.some(s => s.yAxisId === axis));
}
