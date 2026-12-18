import type { JsonSchema, SchemaOrRef } from './openapi.types';

/**
 * Built-in JSON Schemas (OpenAPI 3.1 / JSON Schema 2020-12) for BarJS response envelopes.
 */
export const BAR_COMPONENT_SCHEMAS: Record<string, JsonSchema> = {
  BaRMetadata: {
    type: 'object',
    properties: {
      request_id: { type: 'string', description: 'Unique request identifier' },
      server_time: { type: 'string', format: 'date-time' },
      status_code: { type: 'integer' },
      duration_ms: { type: 'number', description: 'Request duration in milliseconds' },
    },
    required: ['request_id', 'server_time', 'status_code'],
    additionalProperties: true,
  },
  BaRErrorDetail: {
    type: 'object',
    properties: {
      field: { type: 'string' },
      message: { type: 'string' },
      code: { type: 'string' },
    },
    required: ['message'],
  },
  BaRResponseError: {
    type: 'object',
    properties: {
      code: { type: 'string' },
      message: { type: 'string' },
      details: {
        type: 'array',
        items: { $ref: '#/components/schemas/BaRErrorDetail' },
      },
    },
    required: ['code', 'message'],
  },
  BaROffsetPaginationMeta: {
    type: 'object',
    properties: {
      strategy: { type: 'string', const: 'offset' },
      total: { type: 'integer', minimum: 0 },
      page: { type: 'integer', minimum: 1 },
      limit: { type: 'integer', minimum: 1 },
      total_pages: { type: 'integer', minimum: 0 },
      has_next: { type: 'boolean' },
      has_prev: { type: 'boolean' },
    },
    required: [
      'strategy',
      'total',
      'page',
      'limit',
      'total_pages',
      'has_next',
      'has_prev',
    ],
  },
  BaRCursorPaginationMeta: {
    type: 'object',
    properties: {
      strategy: { type: 'string', const: 'cursor' },
      limit: { type: 'integer', minimum: 1 },
      next_cursor: { type: ['string', 'null'] },
      prev_cursor: { type: ['string', 'null'] },
      has_next: { type: 'boolean' },
      has_prev: { type: 'boolean' },
    },
    required: [
      'strategy',
      'limit',
      'next_cursor',
      'prev_cursor',
      'has_next',
      'has_prev',
    ],
  },
  BaRProblemDetails: {
    type: 'object',
    description: 'RFC 9457 Problem Details for HTTP APIs',
    properties: {
      type: { type: 'string', format: 'uri-reference' },
      title: { type: 'string' },
      status: { type: 'integer' },
      detail: { type: 'string' },
      instance: { type: 'string', format: 'uri-reference' },
      errors: {
        type: 'array',
        items: { $ref: '#/components/schemas/BaRErrorDetail' },
      },
    },
    additionalProperties: true,
  },
};

function metadataSchema(extraMeta?: SchemaOrRef): JsonSchema {
  if (!extraMeta) {
    return { $ref: '#/components/schemas/BaRMetadata' };
  }
  return {
    allOf: [{ $ref: '#/components/schemas/BaRMetadata' }, extraMeta],
  };
}

/**
 * Wraps a `data` schema in a BarJS `SuccessResponse` envelope.
 */
export function barSuccessSchema(
  dataSchema: SchemaOrRef,
  options?: { metadata?: SchemaOrRef; description?: string },
): JsonSchema {
  return {
    type: 'object',
    ...(options?.description ? { description: options.description } : {}),
    properties: {
      success: { type: 'boolean', const: true },
      message: { type: 'string' },
      data: dataSchema,
      timestamp: { type: 'string', format: 'date-time' },
      metadata: metadataSchema(options?.metadata),
    },
    required: ['success', 'message', 'data', 'timestamp', 'metadata'],
  };
}

/**
 * Builds a BarJS `ErrorResponse` envelope schema.
 */
export function barErrorSchema(options?: {
  metadata?: SchemaOrRef;
  description?: string;
}): JsonSchema {
  return {
    type: 'object',
    ...(options?.description ? { description: options.description } : {}),
    properties: {
      success: { type: 'boolean', const: false },
      data: { type: 'null' },
      error: { $ref: '#/components/schemas/BaRResponseError' },
      timestamp: { type: 'string', format: 'date-time' },
      metadata: metadataSchema(options?.metadata),
    },
    required: ['success', 'data', 'error', 'timestamp', 'metadata'],
  };
}

/**
 * Wraps a `data` schema in a BarJS `DegradedResponse` envelope.
 */
export function barDegradedSchema(
  dataSchema: SchemaOrRef,
  options?: { metadata?: SchemaOrRef; description?: string },
): JsonSchema {
  return {
    type: 'object',
    ...(options?.description ? { description: options.description } : {}),
    properties: {
      success: { type: 'boolean', const: false },
      message: { type: 'string' },
      data: dataSchema,
      error: { $ref: '#/components/schemas/BaRResponseError' },
      timestamp: { type: 'string', format: 'date-time' },
      metadata: metadataSchema(options?.metadata),
    },
    required: ['success', 'message', 'data', 'error', 'timestamp', 'metadata'],
  };
}

/**
 * Wraps an item schema in a paginated BarJS `SuccessResponse` envelope.
 */
export function barPaginatedSchema(
  itemSchema: SchemaOrRef,
  strategy: 'offset' | 'cursor' = 'offset',
  options?: { description?: string },
): JsonSchema {
  const paginationRef =
    strategy === 'cursor'
      ? '#/components/schemas/BaRCursorPaginationMeta'
      : '#/components/schemas/BaROffsetPaginationMeta';

  return barSuccessSchema(
    {
      type: 'array',
      items: itemSchema,
    },
    {
      description: options?.description,
      metadata: {
        type: 'object',
        properties: {
          pagination: { $ref: paginationRef },
        },
        required: ['pagination'],
      },
    },
  );
}
