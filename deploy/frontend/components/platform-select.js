'use client';

import { usePlatforms } from '@/lib/use-platforms';

// Selector reutilizable para escoger una plataforma del backend.
export default function PlatformSelect({ value, onChange, disabled = false }) {
  const { platforms, loading, error } = usePlatforms();

  if (loading) {
    return (
      <select disabled>
        <option>Loading platform...</option>
      </select>
    );
  }

  if (error) {
    return (
      <select disabled>
        <option>Error loading platform</option>
      </select>
    );
  }

  return (
    <select value={value || ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      <option value="">Select one platform</option>
      {platforms.map((platform) => (
        <option key={platform.id} value={platform.id}>
          {platform.name} ({platform.code})
        </option>
      ))}
    </select>
  );
}
