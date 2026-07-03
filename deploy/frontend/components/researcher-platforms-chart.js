'use client';

import SimpleChart from '@/components/simple-chart';

// Variante de gráfico que agrupa publicaciones por plataforma para un investigador.
// Se mantiene documentada como componente reutilizable de análisis.
export default function ResearcherPlatformsChart({ researcher, researcherName }) {
  if (!researcher || !researcher.platforms) {
    return <p style={{ color: 'var(--muted)' }}>No hay datos por plataforma para este investigador</p>;
  }

  // Extraemos la lista de plataformas y preparamos la estructura del gráfico.
  const platforms = researcher.platforms;
  const datasets = [];
  const allYears = new Set();

  // Recolectar todos los años de todas las plataformas.
  platforms.forEach((platform) => {
    platform.data?.forEach((point) => {
      allYears.add(point.year);
    });
  });

  const sortedYears = Array.from(allYears).sort((a, b) => a - b);

  // Cada plataforma se convierte en una línea independiente.
  platforms.forEach((platform, index) => {
    const counts = sortedYears.map((year) => {
      const point = platform.data?.find((p) => p.year === year);
      return point?.count ?? 0;
    });

    const colors = [
      '#3b82f6', // Blue
      '#ef4444', // Red
      '#10b981', // Green
      '#f59e0b', // Amber
      '#8b5cf6', // Purple
      '#ec4899', // Pink
      '#14b8a6', // Teal
      '#f97316', // Orange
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

  // Sin datos en el eje temporal o sin datasets, no se intenta renderizar.
  if (sortedYears.length === 0 || datasets.length === 0) {
    return <p style={{ color: 'var(--muted)' }}>No hay datos de plataformas disponibles</p>;
  }

  // El gráfico queda completamente parametrizado para reutilizarlo en otras vistas.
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
