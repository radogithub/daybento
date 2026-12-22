interface Env {
  POLAR_ORGANIZATION_ID?: string;
}

interface ValidateBody {
  licenseKey?: string;
}

// Per-isolate sliding window rate limit (10 attempts / 60s per client IP)
const attemptsByIp = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 10;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (attemptsByIp.get(ip) ?? []).filter((ts) => now - ts < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    attemptsByIp.set(ip, recent);
    return true;
  }
  recent.push(now);
  attemptsByIp.set(ip, recent);
  return false;
}

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  try {
    const ip = context.request.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (isRateLimited(ip)) {
      return Response.json(
        { valid: false, error: 'Too many activation attempts. Please wait a minute and try again.' },
        { status: 429 }
      );
    }

    const body = (await context.request.json()) as ValidateBody;
    const key = body.licenseKey?.trim() ?? '';

    if (!key || key.length < 8) {
      return Response.json(
        { valid: false, error: 'Please enter a valid license key.' },
        { status: 400 }
      );
    }

    const orgId =
      context.env.POLAR_ORGANIZATION_ID || 'ff4d1409-dfb6-408c-9e13-9fbfc8086142';

    const res = await fetch('https://api.polar.sh/v1/customer-portal/license-keys/validate', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        key,
        organization_id: orgId,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      status?: string;
      detail?: string;
    };

    if (!res.ok) {
      return Response.json(
        { valid: false, error: data.detail || 'License key not found or invalid.' },
        { status: 400 }
      );
    }

    if (data.status === 'revoked') {
      return Response.json(
        { valid: false, error: 'This license key has been revoked.' },
        { status: 400 }
      );
    }

    if (data.status === 'disabled') {
      return Response.json(
        { valid: false, error: 'This license key is expired or disabled.' },
        { status: 400 }
      );
    }

    if (data.status !== 'granted') {
      return Response.json(
        { valid: false, error: data.detail || 'License key is not active.' },
        { status: 400 }
      );
    }

    return Response.json({ valid: true });
  } catch {
    return Response.json(
      { valid: false, error: 'Could not verify license key right now. Please try again.' },
      { status: 500 }
    );
  }
};
