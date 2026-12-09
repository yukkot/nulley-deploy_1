-- Paso 2 (índices WoS y categorías JCR): SOLO AGREGA columnas. No borra ni modifica datos.
-- Idempotente: se puede ejecutar más de una vez. Aplicar en el servidor ANTES de desplegar el código.
ALTER TABLE journal_impact
  ADD COLUMN IF NOT EXISTS "eissn" varchar(20),
  ADD COLUMN IF NOT EXISTS "editions" varchar(50),
  ADD COLUMN IF NOT EXISTS "categories" text,
  ADD COLUMN IF NOT EXISTS "categoryQuartiles" jsonb;

ALTER TABLE publication_details
  ADD COLUMN IF NOT EXISTS "jcrEditions" varchar(50),
  ADD COLUMN IF NOT EXISTS "jcrCategories" text;
