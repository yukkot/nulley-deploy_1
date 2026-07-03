"use client";
import { useRef, useEffect, useState } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function SimpleChart({ type = 'line', labels = [], values = [], datasets = null, options = {}, onBarClick = null }) {
  const chartRef = useRef();
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    setIsDark(theme === 'dark');

    const observer = new MutationObserver(() => {
      const newTheme = document.documentElement.getAttribute('data-theme') || 'dark';
      setIsDark(newTheme === 'dark');
    });

    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, []);

  const getChartColors = () => {
    if (isDark) {
      return {
        gridColor: 'rgba(255,255,255,0.03)',
        tickColor: 'rgba(255,255,255,0.7)',
        tooltipBg: 'rgba(2,6,23,0.95)',
        tooltipText: '#fff',
        tooltipBody: '#dbeafe',
        borderColor: 'rgba(125,211,252,0.95)',
        bgGradient1: 'rgba(125,211,252,0.28)',
        bgGradient2: 'rgba(167,139,250,0.08)',
      };
    } else {
      return {
        gridColor: 'rgba(10,22,44,0.08)',
        tickColor: 'rgba(10,22,44,0.6)',
        tooltipBg: 'rgba(255,255,255,0.95)',
        tooltipText: '#0d1a31',
        tooltipBody: '#10203a',
        borderColor: 'rgba(0,95,204,0.8)',
        bgGradient1: 'rgba(0,95,204,0.15)',
        bgGradient2: 'rgba(14,165,233,0.06)',
      };
    }
  };

  const colors = getChartColors();

  const primaryDataset = {
    label: 'Publications',
    data: values,
    borderColor: (context) => {
      const ctx = context.chart.ctx;
      const gradient = ctx.createLinearGradient(0, 0, 0, 200);
      gradient.addColorStop(0, colors.borderColor);
      gradient.addColorStop(1, colors.borderColor.replace('0.95', '0.4'));
      return gradient;
    },
    backgroundColor: (context) => {
      const ctx = context.chart.ctx;
      const gradient = ctx.createLinearGradient(0, 0, 0, 200);
      gradient.addColorStop(0, colors.bgGradient1);
      gradient.addColorStop(1, colors.bgGradient2);
      return gradient;
    },
    tension: 0.35,
    pointRadius: 3,
    pointHoverRadius: 6,
    fill: true,
  };

  const data = {
    labels,
    datasets: datasets ?? [primaryDataset],
  };

  // Handler de click: detecta la barra clickeada y devuelve su label/índice al padre.
  const handleClick = (event) => {
    if (!onBarClick || !chartRef.current) return;
    const chart = chartRef.current;
    const elements = chart.getElementsAtEventForMode(
      event,
      'nearest',
      { intersect: true },
      false,
    );
    if (elements.length > 0) {
      const { index } = elements[0];
      onBarClick({ index, label: labels[index], value: values[index] });
    }
  };

  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: handleClick,
    plugins: {
      legend: { display: datasets !== null },
      tooltip: {
        backgroundColor: colors.tooltipBg,
        titleColor: colors.tooltipText,
        bodyColor: colors.tooltipBody,
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: colors.tickColor },
      },
      y: {
        grid: { color: colors.gridColor },
        ticks: { color: colors.tickColor },
      },
    },
  };

  if (type === 'bar') {
    if (!datasets) {
      data.datasets[0].backgroundColor = labels.map((_, i) => {
        if (isDark) {
          const base = [125, 211, 252];
          const alpha = 0.22 + (i % 3) * 0.06;
          return `rgba(${base[0]}, ${base[1]}, ${base[2]}, ${alpha})`;
        } else {
          const base = [0, 95, 204];
          const alpha = 0.15 + (i % 3) * 0.06;
          return `rgba(${base[0]}, ${base[1]}, ${base[2]}, ${alpha})`;
        }
      });
      data.datasets[0].borderRadius = 8;
    }
    return (
      <div style={{ height: 300, backgroundColor: 'var(--panel)', borderRadius: '8px', padding: '1rem', cursor: onBarClick ? 'pointer' : 'default' }}>
        <Bar ref={chartRef} data={data} options={{ ...defaultOptions, ...options }} />
      </div>
    );
  }

  return (
    <div style={{ height: 300, backgroundColor: 'var(--panel)', borderRadius: '8px', padding: '1rem' }}>
      <Line ref={chartRef} data={data} options={{ ...defaultOptions, ...options }} />
    </div>
  );
}