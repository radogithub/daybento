interface Env {
  LEMONSQUEEZY_STORE_ID?: string;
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

    // Optional demo key for testing before connecting a live store
    if (key === 'CHEF-DEMO-2026') {
      return Response.json({ valid: true, demo: true });
    }

    const res = await fetch('https://api.lemonsqueezy.com/v1/licenses/validate', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        license_key: key,
      }),
    });

    const data = (await res.json()) as {
      valid?: boolean;
      error?: string;
      meta?: { store_id?: number };
    };

    if (!res.ok || !data.valid) {
      return Response.json(
        { valid: false, error: data.error || 'Invalid or expired license key.' },
        { status: 400 }
      );
    }

    if (
      context.env.LEMONSQUEEZY_STORE_ID &&
      data.meta?.store_id &&
      String(data.meta.store_id) !== context.env.LEMONSQUEEZY_STORE_ID
    ) {
      return Response.json(
        { valid: false, error: 'License key does not belong to this store.' },
        { status: 403 }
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
