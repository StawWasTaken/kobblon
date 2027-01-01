begin;

-- Two more community roles, and nothing that uses them
-- -----------------------------------------------------------------------
--
-- Staw wants the Staff community (content_id 1618) to fill itself: become
-- staff on Kobblon and you join it with a role that says which staff you
-- are, lose the rank and you are out.
--
-- `community_role` is ('owner', 'admin', 'member') and the staff ranks are
-- superadmin, admin and moderator, so two of the three names he asked for
-- do not exist as values yet.
--
-- This migration adds the values and does nothing else, which is not
-- tidiness. Postgres refuses to USE a new enum value in the transaction
-- that added it: `unsafe use of new value "..." of enum type`. The Supabase
-- SQL editor runs a whole file as one transaction, so an enum addition and
-- its first use in the same file applies here and fails there. It already
-- has, with `asset_kind`. The trigger that uses these goes in 0443.

alter type public.community_role add value if not exists 'moderator';
alter type public.community_role add value if not exists 'staff';

commit;
