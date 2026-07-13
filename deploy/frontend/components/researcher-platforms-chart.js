'use client';

import SimpleChart from '@/components/simple-chart';

export default function ResearcherPlatformsChart({ researcher, researcherName }) {
  if (!researcher || !researcher.platforms) {
    return <p style={{ color: 'var(--muted)' }}>There is no data by platform for this researcher</p>;
  }

  const platforms = researcher.platforms;
  const datasets = [];
  const allYears = new Set();

  platforms.forEach((platform) => {
    platform.data?.forEach((point) => {
      allYears.add(point.year);
    });
  });

  const sortedYears = Array.from(allYears).sort((a, b) => a - b);

  platforms.forEach((platform, index) => {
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

    const platformName = platform.name || platform.platform || `Platform ${index + 1}`;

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

  if (sortedYears.length === 0 || datasets.length === 0) {
    return <p style={{ color: 'var(--muted)' }}>No platform data is available</p>;
  }

  return (
    <SimpleChart
      type="line"
      labels={sortedYears.map(String)}
      datasets={datasets}
      title={`Publicaciones por plataforma: ${researcherName}`}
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
