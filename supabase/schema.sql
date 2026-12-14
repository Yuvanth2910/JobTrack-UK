-- JobTrack UK
-- Database setup for a new Supabase project.
-- Run once using the Supabase SQL Editor.
-- Do not run against an existing JobTrack UK database.

BEGIN;

CREATE TABLE public.applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    company_name TEXT NOT NULL,
    job_title TEXT NOT NULL,
    location TEXT NOT NULL,
    employment_type TEXT NOT NULL,

    application_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL DEFAULT 'Applied',

    salary TEXT,
    job_url TEXT,
    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT applications_company_name_check
        CHECK (
            char_length(company_name) <= 150
            AND company_name ~ '[^[:space:]]'
        ),

    CONSTRAINT applications_job_title_check
        CHECK (
            char_length(job_title) <= 150
            AND job_title ~ '[^[:space:]]'
        ),

    CONSTRAINT applications_location_check
        CHECK (
            char_length(location) <= 150
            AND location ~ '[^[:space:]]'
        ),

    CONSTRAINT applications_employment_type_check
        CHECK (
            employment_type IN (
                'Full-time',
                'Part-time',
                'Internship',
                'Contract',
                'Placement'
            )
        ),

    CONSTRAINT applications_status_check
        CHECK (
            status IN (
                'Applied',
                'Under Review',
                'Interview',
                'Offer',
                'Rejected',
                'Withdrawn'
            )
        ),

    CONSTRAINT applications_salary_check
        CHECK (
            salary IS NULL
            OR char_length(salary) <= 100
        ),

    CONSTRAINT applications_job_url_check
        CHECK (
            job_url IS NULL
            OR (
                char_length(job_url) <= 2048
                AND (
                    job_url = ''
                    OR job_url ~* '^https?://[^[:space:]]+$'
                )
            )
        ),

    CONSTRAINT applications_notes_check
        CHECK (
            notes IS NULL
            OR char_length(notes) <= 5000
        )
);

-- Query indexes

CREATE INDEX applications_user_id_idx
    ON public.applications (user_id);

CREATE INDEX applications_created_at_idx
    ON public.applications (created_at DESC);

-- Row Level Security

ALTER TABLE public.applications
    ENABLE ROW LEVEL SECURITY;

CREATE POLICY applications_select_own
    ON public.applications
    FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY applications_insert_own
    ON public.applications
    FOR INSERT
    TO authenticated
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY applications_update_own
    ON public.applications
    FOR UPDATE
    TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY applications_delete_own
    ON public.applications
    FOR DELETE
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- Least-privilege permissions

REVOKE ALL PRIVILEGES
    ON TABLE public.applications FROM PUBLIC;

REVOKE ALL PRIVILEGES
    ON TABLE public.applications FROM anon;

REVOKE ALL PRIVILEGES
    ON TABLE public.applications FROM authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
    ON TABLE public.applications TO authenticated;

GRANT ALL PRIVILEGES
    ON TABLE public.applications TO service_role;

COMMIT;
