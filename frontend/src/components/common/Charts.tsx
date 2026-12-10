import type { ReactNode } from 'react';
import { Body1, Card, Subtitle1, Title2 } from '@fluentui/react-components';
import { DonutChart, GaugeChart, HorizontalBarChartWithAxis, ResponsiveContainer, VerticalBarChart } from '@fluentui/react-charts';

interface ChartValue {
  label: string;
  value: number;
  color?: string;
}

export function MetricCard({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card appearance="outline" className="metric-card">
      <Body1 className="muted">{label}</Body1>
      <Title2>{value}</Title2>
    </Card>
  );
}

export function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card appearance="outline" className="chart-card">
      <Subtitle1 as="h2">{title}</Subtitle1>
      {children}
    </Card>
  );
}

export function DistributionChart({ title, values, kind = 'bars' }: {
  title: string;
  values: ChartValue[];
  kind?: 'bars' | 'donut' | 'horizontal';
}) {
  const hasValues = values.some(({ value }) => value > 0);

  return (
    <ChartCard title={title}>
      {hasValues ? (
        <figure>
          <figcaption className="visually-hidden">{values.map(({ label, value }) => `${label}: ${value}`).join(' · ')}</figcaption>
          {kind === 'donut' && (
            <ResponsiveContainer height={270}>
              <DonutChart
                culture="es-UY"
                data={{ chartTitle: title, chartData: values.filter(({ value }) => value > 0).map(({ label, value, color }) => ({ legend: label, data: value, color })) }}
                innerRadius={64}
                roundCorners
              />
            </ResponsiveContainer>
          )}
          {kind === 'bars' && (
            <ResponsiveContainer height={270}>
              <VerticalBarChart
                culture="es-UY"
                chartTitle={title}
                data={values.map(({ label, value, color }) => ({ x: label, y: value, color }))}
                barWidth="auto"
                hideLegend
              />
            </ResponsiveContainer>
          )}
          {kind === 'horizontal' && (
            <ResponsiveContainer height={Math.max(240, values.length * 35 + 70)}>
              <HorizontalBarChartWithAxis
                culture="es-UY"
                chartTitle={title}
                data={values.map(({ label, value, color }) => ({ y: label, x: value, color }))}
                barHeight={16}
                hideLegend
              />
            </ResponsiveContainer>
          )}
        </figure>
      ) : <Body1 className="chart-empty muted">Sin datos</Body1>}
    </ChartCard>
  );
}

export function PercentGauge({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <ChartCard title={label}>
      <ResponsiveContainer height={235}>
        <GaugeChart
          chartValue={value}
          variant="single-segment"
          segments={[{ legend: label, size: 100, color }]}
          hideLegend
          hideTooltip
          culture="es-UY"
        />
      </ResponsiveContainer>
    </ChartCard>
  );
}
