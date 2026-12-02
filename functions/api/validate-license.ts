interface Env {
  POLAR_ORGANIZATION_ID?: string;
}

interface ValidateBody {
  licenseKey?: string;
}

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  try {
    const body = (await context.request.json()) as ValidateBody;
    const key = body.licenseKey?.trim() ?? '';

    if (!key) {
      return Response.json({ valid: false, error: 'License key is required.' }, { status: 400 });
    }

    // Optional demo key for testing before connecting a live Polar.sh product
    if (key === 'CHEF-DEMO-2026') {
      return Response.json({ valid: true, demo: true });
    }

    const orgId = context.env.POLAR_ORGANIZATION_ID;
    if (!orgId) {
      return Response.json(
        {
          valid: false,
          error: 'POLAR_ORGANIZATION_ID is not configured on the server yet.',
        },
        { status: 500 }
      );
    }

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

    const data = (await res.json()) as {
      id?: string;
      status?: string;
      detail?: string;
    };

    if (!res.ok || data.status !== 'granted') {
      return Response.json(
        { valid: false, error: data.detail || 'Invalid, revoked, or expired license key.' },
        { status: 400 }
      );
    }

    return Response.json({ valid: true });
  } catch {
    return Response.json(
      { valid: false, error: 'Could not verify license key right now.' },
      { status: 500 }
    );
  }
};
