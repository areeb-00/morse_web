CREATE TABLE IF NOT EXISTS morse_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name text NOT NULL,
  signal text NOT NULL CHECK (signal IN ('.', '-')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE morse_signals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "signals_select_all" ON morse_signals;
CREATE POLICY "signals_select_all"
ON morse_signals FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "signals_insert_all" ON morse_signals;
CREATE POLICY "signals_insert_all"
ON morse_signals FOR INSERT
TO authenticated WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_morse_signals_created ON morse_signals (created_at DESC);