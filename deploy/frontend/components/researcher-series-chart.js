'use client';

import { useResearcherSeries } from '@/lib/use-statistics';
import SimpleChart from '@/components/simple-chart';

export default function ResearcherSeriesChart() {
  const { series, loading, error } = useResearcherSeries();

  if (loading) return <p>Loading data by platform...</p>;
  if (error) return <p style={{ color: '#dc2626' }}>Error: {error}</p>;
  if (!series || series.length === 0) return <p>No data is available</p>;

  const allYears = new Set();
  series.forEach((platform) => {
    platform.data?.forEach((point) => {
      allYears.add(point.year);
    });
  });

  const sortedYears = Array.from(allYears).sort((a, b) => a - b);
  const datasets = [];

  series.forEach((platform, index) => {
    const counts = sortedYears.map((year) => {
      const point = platform.data?.find((p) => p.year === year);
      return point?.count ?? 0;
    });

    const colors = [
      '#3b82f6', 
      '#ef4444', 
      '#10b981', 
      '#f59e0b', 
      '#8b5cf6', 
      '#ec4899', 
      '#14b8a6', 
      '#f97316', 
    ];

    const platformName = platform.platform || `Platform ${index + 1}`;

    datasets.push({
      label: platformName,
      data: counts,
      borderColor: colors[index % colors.length],
      backgroundColor: `${colors[index % colors.length]}20`,
      borderWidth: 2,
      tension: 0.4,
      fill: false,
    });
  });

  return (
    <SimpleChart
      type="line"
      labels={sortedYears.map(String)}
      datasets={datasets}
      title="Publications by platform (annual)"
      options={{
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
            },
          },
        },
      }}
    />
  );
}
