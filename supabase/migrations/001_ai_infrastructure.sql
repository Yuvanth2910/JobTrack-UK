BEGIN;

-- =====================================================
-- 1. AI CONVERSATIONS
-- =====================================================

CREATE TABLE public.ai_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    title TEXT NOT NULL DEFAULT 'New conversation',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ai_conversations_title_check
        CHECK (
            char_length(title) BETWEEN 1 AND 150
            AND title ~ '[^[:space:]]'
        ),

    CONSTRAINT ai_conversations_owner_unique
        UNIQUE (id, user_id)
);

CREATE INDEX ai_conversations_user_updated_idx
    ON public.ai_conversations (
        user_id,
        updated_at DESC
    );

-- =====================================================
-- 2. AI MESSAGES
-- =====================================================

CREATE TABLE public.ai_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    conversation_id UUID NOT NULL,

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    role TEXT NOT NULL,

    content TEXT NOT NULL,

    model TEXT,

    input_tokens INTEGER,

    output_tokens INTEGER,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ai_messages_conversation_owner_fk
        FOREIGN KEY (conversation_id, user_id)
        REFERENCES public.ai_conversations(id, user_id)
        ON DELETE CASCADE,

    CONSTRAINT ai_messages_role_check
        CHECK (role IN ('user', 'assistant')),

    CONSTRAINT ai_messages_content_check
        CHECK (
            char_length(content) BETWEEN 1 AND 24000
            AND content ~ '[^[:space:]]'
        ),

    CONSTRAINT ai_messages_input_tokens_check
        CHECK (input_tokens >= 0),

    CONSTRAINT ai_messages_output_tokens_check
        CHECK (output_tokens >= 0),

    CONSTRAINT ai_messages_model_check
        CHECK (
            model IS NULL
            OR char_length(model) BETWEEN 1 AND 100
        )
);

CREATE INDEX ai_messages_conversation_created_idx
    ON public.ai_messages (
        conversation_id,
        created_at,
        id
    );

CREATE INDEX ai_messages_user_idx
    ON public.ai_messages (user_id);

-- =====================================================
-- 3. PER-USER DAILY AI USAGE
-- =====================================================

CREATE TABLE public.ai_usage (
    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    usage_date DATE NOT NULL,

    request_count INTEGER NOT NULL DEFAULT 0,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (user_id, usage_date),

    CONSTRAINT ai_usage_request_count_check
        CHECK (request_count >= 0)
);

-- =====================================================
-- 4. PRIVATE GLOBAL DAILY AI USAGE
-- =====================================================

CREATE SCHEMA IF NOT EXISTS jobtrack_private;

REVOKE ALL ON SCHEMA jobtrack_private
    FROM PUBLIC, anon, authenticated;

CREATE TABLE jobtrack_private.ai_global_usage (
    usage_date DATE PRIMARY KEY,

    request_count INTEGER NOT NULL DEFAULT 0,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT ai_global_usage_count_check
        CHECK (request_count >= 0)
);

REVOKE ALL ON jobtrack_private.ai_global_usage
    FROM PUBLIC, anon, authenticated;

-- =====================================================
-- 5. ENABLE ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE public.ai_conversations
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ai_messages
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.ai_usage
    ENABLE ROW LEVEL SECURITY;

ALTER TABLE jobtrack_private.ai_global_usage
    ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- 6. CONVERSATION OWNERSHIP POLICIES
-- =====================================================

CREATE POLICY ai_conversations_select_own
ON public.ai_conversations
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_conversations_insert_own
ON public.ai_conversations
FOR INSERT
TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_conversations_update_own
ON public.ai_conversations
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_conversations_delete_own
ON public.ai_conversations
FOR DELETE
TO authenticated
USING ((SELECT auth.uid()) = user_id);

-- =====================================================
-- 7. MESSAGE OWNERSHIP POLICIES
-- =====================================================

CREATE POLICY ai_messages_select_own
ON public.ai_messages
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_messages_insert_own_user
ON public.ai_messages
FOR INSERT
TO authenticated
WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND role = 'user'
    AND model IS NULL
    AND input_tokens IS NULL
    AND output_tokens IS NULL
);

-- =====================================================
-- 8. USAGE OWNERSHIP POLICY
-- =====================================================

CREATE POLICY ai_usage_select_own
ON public.ai_usage
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);

-- =====================================================
-- 9. TABLE PERMISSIONS
-- =====================================================

REVOKE ALL ON
    public.ai_conversations,
    public.ai_messages,
    public.ai_usage
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.ai_conversations
TO authenticated;

GRANT SELECT, INSERT
ON public.ai_messages
TO authenticated;

GRANT SELECT
ON public.ai_usage
TO authenticated;

GRANT ALL ON
    public.ai_conversations,
    public.ai_messages,
    public.ai_usage
TO service_role;

-- =====================================================
-- 10. ATOMIC AI USAGE RESERVATION
-- =====================================================

CREATE FUNCTION public.reserve_ai_request(
    p_user_id UUID
)
RETURNS TABLE (
    allowed BOOLEAN,
    reason TEXT,
    remaining INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_date DATE :=
        (pg_catalog.now() AT TIME ZONE 'UTC')::DATE;

    v_user_limit CONSTANT INTEGER := 20;
    v_global_limit CONSTANT INTEGER := 50;

    v_user_count INTEGER;
    v_global_count INTEGER;
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'User identity required'
            USING ERRCODE = '22023';
    END IF;

    INSERT INTO jobtrack_private.ai_global_usage (
        usage_date,
        request_count
    )
    VALUES (v_date, 0)
    ON CONFLICT (usage_date) DO NOTHING;

    SELECT g.request_count
    INTO v_global_count
    FROM jobtrack_private.ai_global_usage AS g
    WHERE g.usage_date = v_date
    FOR UPDATE;

    INSERT INTO public.ai_usage (
        user_id,
        usage_date,
        request_count
    )
    VALUES (p_user_id, v_date, 0)
    ON CONFLICT (user_id, usage_date) DO NOTHING;

    SELECT u.request_count
    INTO v_user_count
    FROM public.ai_usage AS u
    WHERE u.user_id = p_user_id
      AND u.usage_date = v_date
    FOR UPDATE;

    IF v_user_count >= v_user_limit THEN
        RETURN QUERY
        SELECT FALSE, 'USER_LIMIT'::TEXT, 0;

        RETURN;
    END IF;

    IF v_global_count >= v_global_limit THEN
        RETURN QUERY
        SELECT FALSE, 'GLOBAL_LIMIT'::TEXT, 0;

        RETURN;
    END IF;

    UPDATE public.ai_usage AS u
    SET request_count = u.request_count + 1,
        updated_at = pg_catalog.now()
    WHERE u.user_id = p_user_id
      AND u.usage_date = v_date;

    UPDATE jobtrack_private.ai_global_usage AS g
    SET request_count = g.request_count + 1,
        updated_at = pg_catalog.now()
    WHERE g.usage_date = v_date;

    RETURN QUERY
    SELECT
        TRUE,
        'ALLOWED'::TEXT,
        LEAST(
            v_user_limit - v_user_count - 1,
            v_global_limit - v_global_count - 1
        );
END;
$function$;

-- Only the trusted server may reserve AI usage.

REVOKE ALL
ON FUNCTION public.reserve_ai_request(UUID)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.reserve_ai_request(UUID)
TO service_role;

COMMIT;
