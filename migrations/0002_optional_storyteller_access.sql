-- Existing locations stay protected. An open location issues a separate, revocable
-- key for game sync. It cannot be used to rename the location or change access.
ALTER TABLE hosts ADD COLUMN open_key TEXT;
