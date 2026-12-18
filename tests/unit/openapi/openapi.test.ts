import {
  BAR_COMPONENT_SCHEMAS,
  OPENAPI_3_1_DIALECT,
  OPENAPI_3_1_VERSION,
  OpenApiBuilder,
  barDegradedSchema,
  barErrorResponse,
  barErrorSchema,
  barPaginatedResponse,
  barPaginatedSchema,
  barSuccessResponse,
  barSuccessSchema,
  createOpenApiDocument,
  jsonResponse,
  param,
  problemDetailsResponse,
} from '../../../src/openapi';

describe('OpenAPI 3.1 Schema Generator', () => {
  it('creates an OpenAPI 3.1.0 document with BarJS schemas by default', () => {
    const doc = createOpenApiDocument({
      title: 'Test API',
      version: '1.0.0',
    }).build();

    expect(doc.openapi).toBe(OPENAPI_3_1_VERSION);
    expect(doc.jsonSchemaDialect).toBe(OPENAPI_3_1_DIALECT);
    expect(doc.info).toEqual({ title: 'Test API', version: '1.0.0' });
    expect(doc.components?.schemas).toBeDefined();
    expect(Object.keys(doc.components?.schemas ?? {})).toEqual(
      expect.arrayContaining(Object.keys(BAR_COMPONENT_SCHEMAS)),
    );
  });

  it('supports disabling built-in BarJS schemas and dialect', () => {
    const doc = new OpenApiBuilder(
      { title: 'Minimal API', version: '0.1.0' },
      { includeBarSchemas: false, includeDialect: false },
    ).build();

    expect(doc.jsonSchemaDialect).toBeUndefined();
    expect(doc.components?.schemas).toBeUndefined();
  });

  it('registers servers, tags, security schemes, schemas, and routes fluently', () => {
    const doc = createOpenApiDocument({
      title: 'Users API',
      version: '2.0.0',
      description: 'User management service',
    })
      .addServer({ url: 'https://api.example.com/v2', description: 'Production' })
      .addTag({ name: 'Users', description: 'User operations' })
      .addSecurityScheme('bearerAuth', {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      })
      .addSecurityRequirement({ bearerAuth: [] })
      .addSchema('User', {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          email: { type: 'string', format: 'email' },
        },
        required: ['id', 'email'],
      })
      .get('/users/{id}', {
        tags: ['Users'],
        operationId: 'getUser',
        parameters: [param('id', 'path', { type: 'string', format: 'uuid' })],
        responses: {
          '200': barSuccessResponse({ $ref: '#/components/schemas/User' }),
          '404': barErrorResponse('User not found'),
          '500': problemDetailsResponse(),
        },
      })
      .get('/users', {
        tags: ['Users'],
        operationId: 'listUsers',
        parameters: [param('page', 'query', { type: 'integer', minimum: 1 })],
        responses: {
          '200': barPaginatedResponse(
            { $ref: '#/components/schemas/User' },
            'offset',
          ),
        },
      })
      .build();

    expect(doc.servers).toHaveLength(1);
    expect(doc.tags).toHaveLength(1);
    expect(doc.security).toEqual([{ bearerAuth: [] }]);
    expect(doc.components?.securitySchemes?.bearerAuth).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
    expect(doc.paths?.['/users/{id}']?.get?.operationId).toBe('getUser');
    expect(doc.paths?.['/users/{id}']?.get?.parameters?.[0]).toMatchObject({
      name: 'id',
      in: 'path',
      required: true,
    });
    expect(
      doc.paths?.['/users/{id}']?.get?.responses['500'],
    ).toMatchObject({
      content: {
        'application/problem+json': {
          schema: { $ref: '#/components/schemas/BaRProblemDetails' },
        },
      },
    });
  });

  it('generates valid BarJS envelope schemas', () => {
    const success = barSuccessSchema({ type: 'string' });
    expect(success.properties?.success).toEqual({ type: 'boolean', const: true });
    expect(success.required).toEqual([
      'success',
      'message',
      'data',
      'timestamp',
      'metadata',
    ]);

    const err = barErrorSchema();
    expect(err.properties?.data).toEqual({ type: 'null' });
    expect(err.properties?.error).toEqual({
      $ref: '#/components/schemas/BaRResponseError',
    });

    const degraded = barDegradedSchema({ type: 'object' });
    expect(degraded.properties?.success).toEqual({
      type: 'boolean',
      const: false,
    });
    expect(degraded.required).toContain('message');
    expect(degraded.required).toContain('error');

    const cursorPaginated = barPaginatedSchema({ type: 'string' }, 'cursor');
    expect(cursorPaginated.properties?.metadata).toEqual({
      allOf: [
        { $ref: '#/components/schemas/BaRMetadata' },
        {
          type: 'object',
          properties: {
            pagination: { $ref: '#/components/schemas/BaRCursorPaginationMeta' },
          },
          required: ['pagination'],
        },
      ],
    });
  });

  it('serializes to JSON via toJSON and toString', () => {
    const builder = createOpenApiDocument({
      title: 'JSON API',
      version: '1.0.0',
    }).post('/ping', {
      responses: {
        '200': jsonResponse('Pong', { type: 'string', const: 'pong' }),
      },
    });

    const parsed = JSON.parse(builder.toString(false));
    expect(parsed.openapi).toBe('3.1.0');
    expect(parsed.paths['/ping'].post.responses['200'].description).toBe('Pong');
    expect(JSON.stringify(builder)).toBe(builder.toString(false));
  });
});
