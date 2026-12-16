BEGIN;

CREATE FUNCTION public.save_ai_exchange(
    p_user_id UUID,
    p_conversation_id UUID,
    p_prompt TEXT,
    p_response TEXT,
    p_model TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_conversation_id UUID;
    v_conversation_count INTEGER;
    v_message_count INTEGER;
    v_title TEXT;
    v_now TIMESTAMPTZ;
BEGIN
    -- Validate required inputs.

    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'User identity required'
            USING ERRCODE = '22023';
    END IF;

    IF p_prompt IS NULL
        OR char_length(p_prompt) NOT BETWEEN 1 AND 12000
        OR p_prompt !~ '[^[:space:]]'
    THEN
        RAISE EXCEPTION 'Invalid prompt'
            USING ERRCODE = '22023';
    END IF;

    IF p_response IS NULL
        OR char_length(p_response) NOT BETWEEN 1 AND 24000
        OR p_response !~ '[^[:space:]]'
    THEN
        RAISE EXCEPTION 'Invalid response'
            USING ERRCODE = '22023';
    END IF;

    IF p_model IS NULL
        OR char_length(p_model) NOT BETWEEN 1 AND 100
        OR p_model !~ '[^[:space:]]'
    THEN
        RAISE EXCEPTION 'Invalid model'
            USING ERRCODE = '22023';
    END IF;

    -- Serialise storage operations for the same user.

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended(
            p_user_id::TEXT,
            0
        )
    );

    v_now := pg_catalog.clock_timestamp();

    -- Create a conversation when no ID is supplied.

    IF p_conversation_id IS NULL THEN

        SELECT COUNT(*)
        INTO v_conversation_count
        FROM public.ai_conversations
        WHERE user_id = p_user_id;

        IF v_conversation_count >= 50 THEN
            RAISE EXCEPTION 'CONVERSATION_LIMIT'
                USING ERRCODE = 'P0001';
        END IF;

        v_title := pg_catalog.left(
            pg_catalog.btrim(
                pg_catalog.regexp_replace(
                    p_prompt,
                    '[[:space:]]+',
                    ' ',
                    'g'
                )
            ),
            150
        );

        INSERT INTO public.ai_conversations (
            user_id,
            title,
            created_at,
            updated_at
        )
        VALUES (
            p_user_id,
            v_title,
            v_now,
            v_now
        )
        RETURNING id INTO v_conversation_id;

    ELSE

        -- Verify ownership and lock the conversation.

        SELECT id
        INTO v_conversation_id
        FROM public.ai_conversations
        WHERE id = p_conversation_id
          AND user_id = p_user_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'CONVERSATION_NOT_FOUND'
                USING ERRCODE = 'P0001';
        END IF;

    END IF;

    -- Enforce the maximum message count.

    SELECT COUNT(*)
    INTO v_message_count
    FROM public.ai_messages
    WHERE conversation_id = v_conversation_id
      AND user_id = p_user_id;

    IF v_message_count + 2 > 100 THEN
        RAISE EXCEPTION 'MESSAGE_LIMIT'
            USING ERRCODE = 'P0001';
    END IF;

    -- Save both messages atomically.

    INSERT INTO public.ai_messages (
        conversation_id,
        user_id,
        role,
        content,
        model,
        created_at
    )
    VALUES
    (
        v_conversation_id,
        p_user_id,
        'user',
        p_prompt,
        NULL,
        v_now
    ),
    (
        v_conversation_id,
        p_user_id,
        'assistant',
        p_response,
        p_model,
        v_now + INTERVAL '1 microsecond'
    );

    UPDATE public.ai_conversations
    SET updated_at = v_now + INTERVAL '1 microsecond'
    WHERE id = v_conversation_id
      AND user_id = p_user_id;

    RETURN v_conversation_id;
END;
$function$;

-- Restrict execution to the trusted server.

REVOKE ALL
ON FUNCTION public.save_ai_exchange(
    UUID, UUID, TEXT, TEXT, TEXT
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.save_ai_exchange(
    UUID, UUID, TEXT, TEXT, TEXT
)
TO service_role;

COMMIT;
