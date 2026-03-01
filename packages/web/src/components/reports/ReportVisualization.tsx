import { useMemo } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  AreaChart,
  Area,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { formatCurrency } from '../../lib/utils';
import type { ReportResult, ChartType } from '../../services/customReports.api';

const COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#F97316', // orange
];

interface ReportVisualizationProps {
  result: ReportResult;
  chartType: ChartType;
  height?: number;
}

export function ReportVisualization({
  result,
  chartType,
  height = 300,
}: ReportVisualizationProps) {
  const { data, meta } = result;

  // Get metric keys (exclude groupBy keys)
  const metricKeys = useMemo(() => {
    if (data.length === 0) return [];
    const allKeys = Object.keys(data[0]);
    // Group by keys are stored in the config
    const groupByKeys = meta.config.groupBy?.map((g) => g.field) || [];
    return allKeys.filter((key) => !groupByKeys.includes(key));
  }, [data, meta.config.groupBy]);

  // Get the first group by key for x-axis
  const xAxisKey = meta.config.groupBy?.[0]?.field;

  // Format value based on field name
  const formatValue = (value: number, key: string): string => {
    // Check if it looks like a currency field
    const currencyFields = ['total', 'amount', 'revenue', 'value', 'paid', 'due', 'subtotal'];
    const isCurrency = currencyFields.some((f) => key.toLowerCase().includes(f));

    if (isCurrency) {
      return formatCurrency(value);
    }
    return value.toLocaleString();
  };

  // Single number display
  if (chartType === 'number') {
    const firstMetric = metricKeys[0];
    const value = data[0]?.[firstMetric] ?? 0;
    const label = meta.config.metrics[0]?.label || firstMetric;

    return (
      <div className="flex flex-col items-center justify-center py-8">
        <div className="text-5xl font-bold text-foreground">
          {formatValue(value, firstMetric)}
        </div>
        <p className="text-sm text-muted-foreground mt-2">{label}</p>
      </div>
    );
  }

  // Table display
  if (chartType === 'table') {
    if (data.length === 0) {
      return (
        <div className="flex items-center justify-center h-32 text-muted-foreground">
          No data available
        </div>
      );
    }

    const columns = Object.keys(data[0]);

    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              {columns.map((col) => (
                <th
                  key={col}
                  className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                >
                  {col.replace(/_/g, ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.map((row, i) => (
              <tr key={i} className="hover:bg-accent/50 transition-colors">
                {columns.map((col) => (
                  <td key={col} className="px-4 py-3 text-foreground">
                    {typeof row[col] === 'number'
                      ? formatValue(row[col], col)
                      : String(row[col] ?? '-')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // Chart displays
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center text-muted-foreground" style={{ height }}>
        No data available
      </div>
    );
  }

  // Pie / Donut chart
  if (chartType === 'pie' || chartType === 'donut') {
    const firstMetric = metricKeys[0];
    const pieData = data.map((d, i) => ({
      name: xAxisKey ? String(d[xAxisKey] || `Item ${i + 1}`) : `Item ${i + 1}`,
      value: d[firstMetric] || 0,
    }));

    return (
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={pieData}
            cx="50%"
            cy="50%"
            labelLine={false}
            outerRadius={chartType === 'donut' ? 100 : 80}
            innerRadius={chartType === 'donut' ? 60 : 0}
            fill="#8884d8"
            dataKey="value"
            label={({ name, percent }) =>
              `${name} (${((percent || 0) * 100).toFixed(0)}%)`
            }
          >
            {pieData.map((_, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number) => formatValue(value, firstMetric)}
            contentStyle={{
              backgroundColor: '#18181b',
              border: '1px solid #27272a',
              borderRadius: '8px',
              color: '#fff',
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  // Line chart
  if (chartType === 'line') {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis
            dataKey={xAxisKey}
            tick={{ fill: '#71717a', fontSize: 12 }}
            axisLine={{ stroke: '#27272a' }}
          />
          <YAxis
            tick={{ fill: '#71717a', fontSize: 12 }}
            axisLine={{ stroke: '#27272a' }}
            tickFormatter={(v) => v.toLocaleString()}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#18181b',
              border: '1px solid #27272a',
              borderRadius: '8px',
              color: '#fff',
            }}
            formatter={(value: number, name: string) => [formatValue(value, name), name]}
          />
          <Legend />
          {metricKeys.map((key, index) => (
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              stroke={COLORS[index % COLORS.length]}
              name={meta.config.metrics[index]?.label || key}
              strokeWidth={2}
              dot={{ fill: COLORS[index % COLORS.length], strokeWidth: 0 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  // Area chart
  if (chartType === 'area') {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis
            dataKey={xAxisKey}
            tick={{ fill: '#71717a', fontSize: 12 }}
            axisLine={{ stroke: '#27272a' }}
          />
          <YAxis
            tick={{ fill: '#71717a', fontSize: 12 }}
            axisLine={{ stroke: '#27272a' }}
            tickFormatter={(v) => v.toLocaleString()}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#18181b',
              border: '1px solid #27272a',
              borderRadius: '8px',
              color: '#fff',
            }}
            formatter={(value: number, name: string) => [formatValue(value, name), name]}
          />
          <Legend />
          {metricKeys.map((key, index) => (
            <Area
              key={key}
              type="monotone"
              dataKey={key}
              stroke={COLORS[index % COLORS.length]}
              fill={COLORS[index % COLORS.length]}
              fillOpacity={0.3}
              name={meta.config.metrics[index]?.label || key}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  // Bar chart (default)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
        <XAxis
          dataKey={xAxisKey}
          tick={{ fill: '#71717a', fontSize: 12 }}
          axisLine={{ stroke: '#27272a' }}
        />
        <YAxis
          tick={{ fill: '#71717a', fontSize: 12 }}
          axisLine={{ stroke: '#27272a' }}
          tickFormatter={(v) => v.toLocaleString()}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#18181b',
            border: '1px solid #27272a',
            borderRadius: '8px',
            color: '#fff',
          }}
          formatter={(value: number, name: string) => [formatValue(value, name), name]}
        />
        <Legend />
        {metricKeys.map((key, index) => (
          <Bar
            key={key}
            dataKey={key}
            fill={COLORS[index % COLORS.length]}
            name={meta.config.metrics[index]?.label || key}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
