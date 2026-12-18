/**
 * OpenAPI 3.1.0 & JSON Schema 2020-12 type definitions.
 */

export type JsonSchemaType =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'array'
  | 'object'
  | 'null';

export interface OpenApiReference {
  $ref: string;
  summary?: string;
  description?: string;
}

export interface JsonSchema {
  $schema?: string;
  $id?: string;
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  title?: string;
  description?: string;
  type?: JsonSchemaType | JsonSchemaType[];
  format?: string;
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  examples?: unknown[];
  readOnly?: boolean;
  writeOnly?: boolean;
  deprecated?: boolean;

  // String
  minLength?: number;
  maxLength?: number;
  pattern?: string;

  // Number / Integer
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;

  // Array
  items?: SchemaOrRef | boolean;
  prefixItems?: SchemaOrRef[];
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;

  // Object
  properties?: Record<string, SchemaOrRef>;
  required?: string[];
  additionalProperties?: boolean | SchemaOrRef;
  minProperties?: number;
  maxProperties?: number;

  // Composition
  allOf?: SchemaOrRef[];
  anyOf?: SchemaOrRef[];
  oneOf?: SchemaOrRef[];
  not?: SchemaOrRef;

  // Extensions
  [key: `x-${string}`]: unknown;
}

export type SchemaOrRef = JsonSchema | OpenApiReference;

export interface OpenApiContact {
  name?: string;
  url?: string;
  email?: string;
}

export interface OpenApiLicense {
  name: string;
  identifier?: string;
  url?: string;
}

export interface OpenApiInfo {
  title: string;
  version: string;
  summary?: string;
  description?: string;
  termsOfService?: string;
  contact?: OpenApiContact;
  license?: OpenApiLicense;
}

export interface OpenApiServerVariable {
  enum?: string[];
  default: string;
  description?: string;
}

export interface OpenApiServer {
  url: string;
  description?: string;
  variables?: Record<string, OpenApiServerVariable>;
}

export interface OpenApiTag {
  name: string;
  description?: string;
  externalDocs?: {
    description?: string;
    url: string;
  };
}

export type ParameterLocation = 'query' | 'header' | 'path' | 'cookie';

export interface OpenApiParameter {
  name: string;
  in: ParameterLocation;
  description?: string;
  required?: boolean;
  deprecated?: boolean;
  allowEmptyValue?: boolean;
  schema?: SchemaOrRef;
  example?: unknown;
}

export interface OpenApiMediaType {
  schema?: SchemaOrRef;
  example?: unknown;
  examples?: Record<string, { summary?: string; description?: string; value?: unknown }>;
}

export interface OpenApiRequestBody {
  description?: string;
  required?: boolean;
  content: Record<string, OpenApiMediaType>;
}

export interface OpenApiHeader {
  description?: string;
  required?: boolean;
  deprecated?: boolean;
  schema?: SchemaOrRef;
}

export interface OpenApiResponse {
  description: string;
  headers?: Record<string, OpenApiHeader | OpenApiReference>;
  content?: Record<string, OpenApiMediaType>;
}

export type HttpMethod =
  | 'get'
  | 'put'
  | 'post'
  | 'delete'
  | 'options'
  | 'head'
  | 'patch'
  | 'trace';

export interface OpenApiOperation {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: (OpenApiParameter | OpenApiReference)[];
  requestBody?: OpenApiRequestBody | OpenApiReference;
  responses: Record<string, OpenApiResponse | OpenApiReference>;
  deprecated?: boolean;
  security?: Record<string, string[]>[];
  servers?: OpenApiServer[];
}

export interface OpenApiPathItem {
  summary?: string;
  description?: string;
  get?: OpenApiOperation;
  put?: OpenApiOperation;
  post?: OpenApiOperation;
  delete?: OpenApiOperation;
  options?: OpenApiOperation;
  head?: OpenApiOperation;
  patch?: OpenApiOperation;
  trace?: OpenApiOperation;
  parameters?: (OpenApiParameter | OpenApiReference)[];
  servers?: OpenApiServer[];
}

export interface OpenApiSecurityScheme {
  type: 'apiKey' | 'http' | 'mutualTLS' | 'oauth2' | 'openIdConnect';
  description?: string;
  name?: string;
  in?: 'query' | 'header' | 'cookie';
  scheme?: string;
  bearerFormat?: string;
  flows?: Record<string, unknown>;
  openIdConnectUrl?: string;
}

export interface OpenApiComponents {
  schemas?: Record<string, SchemaOrRef>;
  responses?: Record<string, OpenApiResponse | OpenApiReference>;
  parameters?: Record<string, OpenApiParameter | OpenApiReference>;
  requestBodies?: Record<string, OpenApiRequestBody | OpenApiReference>;
  headers?: Record<string, OpenApiHeader | OpenApiReference>;
  securitySchemes?: Record<string, OpenApiSecurityScheme | OpenApiReference>;
}

export interface OpenApiDocument {
  openapi: '3.1.0';
  info: OpenApiInfo;
  jsonSchemaDialect?: string;
  servers?: OpenApiServer[];
  paths?: Record<string, OpenApiPathItem>;
  components?: OpenApiComponents;
  security?: Record<string, string[]>[];
  tags?: OpenApiTag[];
}
