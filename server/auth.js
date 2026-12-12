import { getSupabaseClients, supabaseIsConfigured } from './supabase.js';

const COOKIE_NAME = 'qm_session';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

function readCookie(request) {
  const cookies = request.headers.cookie || '';
  const value = cookies.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`));
  if (!value) return null;
  try {
    return JSON.parse(Buffer.from(value.slice(COOKIE_NAME.length + 1), 'base64url').toString());
  } catch {
    return null;
  }
}

function writeCookie(response, session) {
  const value = Buffer.from(JSON.stringify({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })).toString('base64url');
  response.cookie(COOKIE_NAME, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });
}

export function clearSession(response) {
  response.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

export async function getSessionUser(request, response) {
  if (!supabaseIsConfigured()) return null;
  const session = readCookie(request);
  if (!session || typeof session.access_token !== 'string') return null;
  const { auth } = getSupabaseClients();
  const { data, error } = await auth.auth.getUser(session.access_token);
  if (!error && data.user) return data.user;

  if (typeof session.refresh_token !== 'string') return null;
  const refreshed = await auth.auth.refreshSession({ refresh_token: session.refresh_token });
  if (refreshed.error || !refreshed.data.session || !refreshed.data.user) return null;
  writeCookie(response, refreshed.data.session);
  return refreshed.data.user;
}

export async function requireUser(request, response, next) {
  try {
    const user = await getSessionUser(request, response);
    if (!user) return response.status(401).json({ error: 'Sign in to access your uploaded documents.' });
    request.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function signUp(request, response) {
  const { email, password, name } = request.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string' || name.trim().length < 2) {
    return response.status(400).json({ error: 'Enter your name, a valid email address, and a password.' });
  }
  if (password.length < 10 || password.length > 128) {
    return response.status(400).json({ error: 'Choose a password between 10 and 128 characters.' });
  }
  const { auth } = getSupabaseClients();
  const { data, error } = await auth.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { name: name.trim().slice(0, 60) } },
  });
  if (error) return response.status(400).json({ error: error.message });
  if (data.session) writeCookie(response, data.session);
  return response.status(201).json({
    user: data.user ? { id: data.user.id, email: data.user.email, name: data.user.user_metadata?.name || name.trim() } : null,
    requiresEmailConfirmation: !data.session,
  });
}

export async function signIn(request, response) {
  const { email, password } = request.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || password.length > 128) {
    return response.status(400).json({ error: 'Enter your email address and password.' });
  }
  const { auth } = getSupabaseClients();
  const { data, error } = await auth.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error || !data.session || !data.user) {
    return response.status(401).json({ error: 'Email or password is incorrect.' });
  }
  writeCookie(response, data.session);
  return response.json({
    user: { id: data.user.id, email: data.user.email, name: data.user.user_metadata?.name || '' },
  });
}
