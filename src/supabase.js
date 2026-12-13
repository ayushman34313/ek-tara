const { createClient } = require('@supabase/supabase-js');

function getSupabaseUrl() {
  return (process.env.SUPABASE_URL || '').trim();
}

function getSupabasePublishableKey() {
  return (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
}

function getSupabaseServiceRoleKey() {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

function isSupabaseEnabled() {
  return Boolean(getSupabaseUrl() && getSupabasePublishableKey());
}

function hasServiceRoleKey() {
  return Boolean(getSupabaseUrl() && getSupabaseServiceRoleKey());
}

/**
 * Public configuration safe to expose to the browser.
 * NEVER includes SUPABASE_SERVICE_ROLE_KEY.
 */
function getSupabasePublicConfig() {
  return {
    supabaseEnabled: isSupabaseEnabled(),
    supabaseUrl: getSupabaseUrl(),
    supabasePublishableKey: getSupabasePublishableKey()
  };
}

/**
 * Server-side privileged Supabase client (only created when SUPABASE_SERVICE_ROLE_KEY is set).
 */
function createSupabaseAdminClient() {
  if (!hasServiceRoleKey()) return null;
  return createClient(getSupabaseUrl(), getSupabaseServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

/**
 * User-scoped Supabase client enforcing Postgres RLS for the supplied Supabase Auth JWT.
 */
function createSupabaseUserClient(accessToken) {
  if (!isSupabaseEnabled()) return null;
  const options = {
    auth: { persistSession: false, autoRefreshToken: false }
  };
  if (accessToken) {
    options.global = {
      headers: { Authorization: `Bearer ${accessToken}` }
    };
  }
  return createClient(getSupabaseUrl(), getSupabasePublishableKey(), options);
}

module.exports = {
  getSupabaseUrl,
  getSupabasePublishableKey,
  isSupabaseEnabled,
  hasServiceRoleKey,
  getSupabasePublicConfig,
  createSupabaseAdminClient,
  createSupabaseUserClient
};
