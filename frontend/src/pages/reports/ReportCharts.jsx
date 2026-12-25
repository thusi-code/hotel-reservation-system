import { BarChartComponent, LineChartComponent, PieChartComponent } from "@/components/charts";
import { money } from "../reservations/reservationOptions";

const compact = new Intl.NumberFormat("en", { notation: "compact" });

export default function ReportCharts({ charts }) {
    return <div className="grid min-w-0 gap-4 @3xl:grid-cols-2">
        {charts.map(({ title, type, points, currency, color }, i) => {
            const horizontal = type === "horizontal";
            const [name, subtitle] = title.split(" · ");
            const props = {
                title: name, subtitle, height: 280,
                className: i === 2 ? "@3xl:col-span-2" : "",
                empty: !points.some(point => point.value > 0),
                emptyMessage: "No activity for this selection",
                tooltipFormatter: currency ? money : undefined
            };
            if (type === "donut") return <PieChartComponent key={title} {...props}
                data={points} nameKey="label" currency={currency} colors={points.map(p => p.fill)}
                innerRadius="48%" outerRadius="76%" isTotal={false} />;
            const series = [{ key: "value", color, name: horizontal || subtitle?.includes("%") ? subtitle : name }];
            const data = horizontal ? points : points.map(p => ({ ...p, label: p.label.slice(5) }));
            if (type === "line") return <LineChartComponent key={title} {...props} area={false}
                lines={series} data={data} leftAxisDomain={[0, "auto"]} />;
            return <BarChartComponent key={title} {...props} data={data} xAxisKey="label" bars={series}
                height={horizontal && !props.empty ? Math.max(280, points.length * 38 + 80) : 280}
                layout={horizontal ? "vertical" : "horizontal"} barSize={horizontal ? 24 : undefined}
                leftAxisFormatter={value => compact.format(value)} />;
        })}
    </div>;
}
