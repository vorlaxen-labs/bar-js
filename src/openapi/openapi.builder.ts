import {
  BAR_COMPONENT_SCHEMAS,
  barErrorSchema,
  barPaginatedSchema,
  barSuccessSchema,
} from './bar-schemas';
import type {
  HttpMethod,
  OpenApiComponents,
  OpenApiDocument,
  OpenApiInfo,
  OpenApiOperation,
  OpenApiParameter,
  OpenApiPathItem,
  OpenApiReference,
  OpenApiResponse,
  OpenApiSecurityScheme,
  OpenApiServer,
  OpenApiTag,
  SchemaOrRef,
} from './openapi.types';

export const OPENAPI_3_1_VERSION = '3.1.0' as const;
export const OPENAPI_3_1_DIALECT =
  'https://spec.openapis.org/oas/3.1/dialect/base' as const;

export interface OpenApiBuilderOptions {
  /**
   * Include built-in BarJS component schemas (`BaRMetadata`, `BaRResponseError`, etc.).
   * Defaults to `true`.
   */
  includeBarSchemas?: boolean;
  /**
   * Include `jsonSchemaDialect` field in the generated document.
   * Defaults to `true`.
   */
  includeDialect?: boolean;
}

/**
 * Fluent OpenAPI 3.1.0 document builder tailored for BarJS.
 */
export class OpenApiBuilder {
  private readonly doc: OpenApiDocument;

  constructor(info: OpenApiInfo, options?: OpenApiBuilderOptions) {
    const includeBarSchemas = options?.includeBarSchemas ?? true;
    const includeDialect = options?.includeDialect ?? true;

    this.doc = {
      openapi: OPENAPI_3_1_VERSION,
      info: { ...info },
      ...(includeDialect ? { jsonSchemaDialect: OPENAPI_3_1_DIALECT } : {}),
      paths: {},
      components: includeBarSchemas
        ? { schemas: { ...BAR_COMPONENT_SCHEMAS } }
        : {},
    };
  }

  addServer(server: OpenApiServer): this {
    this.doc.servers ??= [];
    this.doc.servers.push(server);
    return this;
  }

  addTag(tag: OpenApiTag): this {
    this.doc.tags ??= [];
    this.doc.tags.push(tag);
    return this;
  }

  addSecurityRequirement(requirement: Record<string, string[]>): this {
    this.doc.security ??= [];
    this.doc.security.push(requirement);
    return this;
  }

  addSchema(name: string, schema: SchemaOrRef): this {
    this.doc.components ??= {};
    this.doc.components.schemas ??= {};
    this.doc.components.schemas[name] = schema;
    return this;
  }

  addSecurityScheme(
    name: string,
    scheme: OpenApiSecurityScheme | OpenApiReference,
  ): this {
    this.doc.components ??= {};
    this.doc.components.securitySchemes ??= {};
    this.doc.components.securitySchemes[name] = scheme;
    return this;
  }

  addComponent<K extends keyof OpenApiComponents>(
    section: K,
    name: string,
    value: NonNullable<OpenApiComponents[K]>[string],
  ): this {
    this.doc.components ??= {};
    const target = (this.doc.components[section] ??= {}) as Record<
      string,
      unknown
    >;
    target[name] = value;
    return this;
  }

  addPath(path: string, item: OpenApiPathItem): this {
    this.doc.paths ??= {};
    this.doc.paths[path] = {
      ...this.doc.paths[path],
      ...item,
    };
    return this;
  }

  addRoute(
    method: HttpMethod,
    path: string,
    operation: OpenApiOperation,
  ): this {
    this.doc.paths ??= {};
    const existing = this.doc.paths[path] ?? {};
    this.doc.paths[path] = {
      ...existing,
      [method]: operation,
    };
    return this;
  }

  get(
    path: string,
    operation: OpenApiOperation,
  ): this {
    return this.addRoute('get', path, operation);
  }

  post(
    path: string,
    operation: OpenApiOperation,
  ): this {
    return this.addRoute('post', path, operation);
  }

  put(
    path: string,
    operation: OpenApiOperation,
  ): this {
    return this.addRoute('put', path, operation);
  }

  patch(
    path: string,
    operation: OpenApiOperation,
  ): this {
    return this.addRoute('patch', path, operation);
  }

  delete(
    path: string,
    operation: OpenApiOperation,
  ): this {
    return this.addRoute('delete', path, operation);
  }

  /**
   * Returns the OpenAPI 3.1.0 document object.
   */
  build(): OpenApiDocument {
    return structuredClone(this.doc);
  }

  /**
   * Alias for `build()` so `JSON.stringify(builder)` works directly.
   */
  toJSON(): OpenApiDocument {
    return this.build();
  }

  /**
   * Serializes the OpenAPI 3.1.0 document to a JSON string.
   */
  toString(pretty = true): string {
    return JSON.stringify(this.doc, null, pretty ? 2 : undefined);
  }
}

/**
 * Creates a new `OpenApiBuilder` instance.
 */
export function createOpenApiDocument(
  info: OpenApiInfo,
  options?: OpenApiBuilderOptions,
): OpenApiBuilder {
  return new OpenApiBuilder(info, options);
}

/**
 * Helper to create an `application/json` OpenAPI response object.
 */
export function jsonResponse(
  description: string,
  schema: SchemaOrRef,
  mediaType = 'application/json',
): OpenApiResponse {
  return {
    description,
    content: {
      [mediaType]: { schema },
    },
  };
}

/**
 * Helper to create a BarJS `SuccessResponse` OpenAPI response object.
 */
export function barSuccessResponse(
  dataSchema: SchemaOrRef,
  description = 'Successful response',
  options?: { metadata?: SchemaOrRef },
): OpenApiResponse {
  return jsonResponse(description, barSuccessSchema(dataSchema, options));
}

/**
 * Helper to create a BarJS `ErrorResponse` OpenAPI response object.
 */
export function barErrorResponse(
  description = 'Error response',
  options?: { metadata?: SchemaOrRef },
): OpenApiResponse {
  return jsonResponse(description, barErrorSchema(options));
}

/**
 * Helper to create a paginated BarJS `SuccessResponse` OpenAPI response object.
 */
export function barPaginatedResponse(
  itemSchema: SchemaOrRef,
  strategy: 'offset' | 'cursor' = 'offset',
  description = 'Paginated response',
): OpenApiResponse {
  return jsonResponse(description, barPaginatedSchema(itemSchema, strategy));
}

/**
 * Helper to create an RFC 9457 `application/problem+json` OpenAPI response object.
 */
export function problemDetailsResponse(
  description = 'Problem Details (RFC 9457)',
): OpenApiResponse {
  return jsonResponse(
    description,
    { $ref: '#/components/schemas/BaRProblemDetails' },
    'application/problem+json',
  );
}

/**
 * Helper to create a path/query/header/cookie parameter.
 */
export function param(
  name: string,
  location: OpenApiParameter['in'],
  schema: SchemaOrRef,
  options?: Omit<OpenApiParameter, 'name' | 'in' | 'schema'>,
): OpenApiParameter {
  return {
    name,
    in: location,
    ...(location === 'path' ? { required: true } : {}),
    schema,
    ...options,
  };
}
