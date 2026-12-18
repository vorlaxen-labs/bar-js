import { WebDispatcher, createWebBar } from '../../../src/adapters/web';
import { BaRResponseBody } from '../../../src/interfaces/IDispatcher.interface';

const sampleBody = (data: unknown = { id: 1 }): BaRResponseBody => ({
  success: true,
  data,
  timestamp: '2026-12-18T12:00:00.000Z',
  metadata: {
    request_id: 'req-1',
    server_time: '2026-12-18T12:00:00.000Z',
    status_code: 200,
  },
});

describe('WebDispatcher & createWebBar', () => {
  it('dispatches a JSON Response with status, headers, and body', async () => {
    const dispatcher = new WebDispatcher();
    const body = sampleBody({ id: 1 });
    const res = dispatcher.dispatch({
      statusCode: 200,
      headers: {
        'X-Custom': 'val',
        'X-Multi': ['a', 'b'],
      },
      body,
      cookies: [],
    });

    expect(res).toBeInstanceOf(Response);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('X-Custom')).toBe('val');
    expect(res.headers.get('X-Multi')).toBe('a, b');
    expect(await res.json()).toEqual(body);
  });

  it('serializes cookies into Set-Cookie headers', () => {
    const dispatcher = new WebDispatcher();
    const expires = new Date('2027-01-01T00:00:00.000Z');
    const res = dispatcher.dispatch({
      statusCode: 200,
      headers: {},
      body: sampleBody({ ok: true }),
      cookies: [
        {
          name: 'sid',
          value: 'abc 123',
          options: {
            maxAge: 3600,
            expires,
            domain: 'example.com',
            path: '/',
            secure: true,
            httpOnly: true,
            sameSite: 'lax',
          },
        },
      ],
    });

    const setCookie = res.headers.get('Set-Cookie');
    expect(setCookie).toContain('sid=abc%20123');
    expect(setCookie).toContain('Max-Age=3600');
    expect(setCookie).toContain(`Expires=${expires.toUTCString()}`);
    expect(setCookie).toContain('Domain=example.com');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
  });

  it('returns null body for 204 and 304 responses', async () => {
    const dispatcher = new WebDispatcher();

    const res204 = dispatcher.dispatch({
      statusCode: 204,
      headers: {},
      body: sampleBody(null),
      cookies: [],
    });
    expect(res204.status).toBe(204);
    expect(await res204.text()).toBe('');

    const res304 = dispatcher.dispatch({
      statusCode: 304,
      headers: { ETag: '"abc"' },
      body: sampleBody(null),
      cookies: [],
    });
    expect(res304.status).toBe(304);
    expect(res304.headers.get('ETag')).toBe('"abc"');
    expect(await res304.text()).toBe('');
  });

  it('creates a fluent ResponseBuilder via createWebBar and propagates request id', async () => {
    const req = new Request('https://example.com/items', {
      headers: { 'x-request-id': 'req-web-42' },
    });

    const response = createWebBar(req)
      .status(200)
      .data({ items: [1, 2] })
      .build() as unknown as Response;

    expect(response).toBeInstanceOf(Response);
    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      success: boolean;
      data: unknown;
      metadata: { request_id: string };
    };
    expect(json.success).toBe(true);
    expect(json.data).toEqual({ items: [1, 2] });
    expect(json.metadata.request_id).toBe('req-web-42');
  });
});
