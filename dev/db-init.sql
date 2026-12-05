-- Local development and CI only: what a Supabase database already has for its auth server.
CREATE ROLE postgres SUPERUSER LOGIN;
CREATE SCHEMA IF NOT EXISTS auth;
