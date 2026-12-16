BEGIN;

-- Restrict direct access to conversation storage.

REVOKE ALL PRIVILEGES ON TABLE
    public.ai_conversations,
    public.ai_messages
FROM PUBLIC, anon, authenticated;

-- Authenticated users may read their own records.
-- Existing SELECT policies enforce ownership.

GRANT SELECT ON TABLE
    public.ai_conversations,
    public.ai_messages
TO authenticated;

-- Only trusted server operations may modify records.

GRANT ALL PRIVILEGES ON TABLE
    public.ai_conversations,
    public.ai_messages
TO service_role;

-- Remove obsolete direct-write policies.

DROP POLICY IF EXISTS ai_conversations_insert_own
ON public.ai_conversations;

DROP POLICY IF EXISTS ai_conversations_update_own
ON public.ai_conversations;

DROP POLICY IF EXISTS ai_conversations_delete_own
ON public.ai_conversations;

DROP POLICY IF EXISTS ai_messages_insert_own_user
ON public.ai_messages;

-- Ensure row-level security remains enabled.

ALTER TABLE public.ai_conversations
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ai_messages
ENABLE ROW LEVEL SECURITY;

COMMIT;
