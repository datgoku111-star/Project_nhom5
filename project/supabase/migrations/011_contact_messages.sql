-- Migration: 011_contact_messages
-- Creates the contact_messages table to store customer inquiries from /contact

CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'ARCHIVED')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON contact_messages(created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

-- Allow public visitors to submit contact messages
DROP POLICY IF EXISTS "Allow public insert to contact_messages" ON contact_messages;
CREATE POLICY "Allow public insert to contact_messages"
  ON contact_messages FOR INSERT
  WITH CHECK (true);

-- Allow authenticated staff to read/update contact messages
DROP POLICY IF EXISTS "Allow authenticated read contact_messages" ON contact_messages;
CREATE POLICY "Allow authenticated read contact_messages"
  ON contact_messages FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated update contact_messages" ON contact_messages;
CREATE POLICY "Allow authenticated update contact_messages"
  ON contact_messages FOR UPDATE
  TO authenticated
  USING (true);
