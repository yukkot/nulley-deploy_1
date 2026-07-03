'use client';

import { useResearcherSeries } from '@/lib/use-statistics';
import SimpleChart from '@/components/simple-chart';

// Componente de gráfico multi-línea por plataforma.
// Hoy no se muestra en la página de estadísticas, pero queda documentado
// como una variante reutilizable del dashboard.
export default function ResearcherSeriesChart() {
  // El hook trae la serie completa cuando el componente se monta.
  const { series, loading, error } = useResearcherSeries();

  // Estados de corte: el render se detiene hasta tener datos válidos.
  if (loading) return <p>Cargando series por plataforma...</p>;
  if (error) return <p style={{ color: '#dc2626' }}>Error: {error}</p>;
  if (!series || series.length === 0) return <p>No hay datos disponibles</p>;

  // Recolectamos todos los años presentes en cualquiera de las plataformas.
  const allYears = new Set();
  series.forEach((platform) => {
    platform.data?.forEach((point) => {
      allYears.add(point.year);
    });
  });

  const sortedYears = Array.from(allYears).sort((a, b) => a - b);
  const datasets = [];

  // Cada plataforma se transforma en un dataset separado para la leyenda.
  series.forEach((platform, index) => {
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

  // SimpleChart recibe labels y datasets ya preparados para Chart.js.
  return (
    <SimpleChart
      type="line"
      labels={sortedYears.map(String)}
      datasets={datasets}
      title="Publicaciones por plataforma (anual)"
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
