import { ZodError } from 'zod';

export interface ErrorSource {
  path: string;
  message: string;
}

export interface FormattedError {
  statusCode: number;
  message: string;
  errorSources: ErrorSource[];
}

export const handleZodError = (err: ZodError): FormattedError => {
  const errorSources: ErrorSource[] = err.issues.map((issue) => ({
    path: issue.path.join('.') || 'request',
    message: issue.message,
  }));

  return {
    statusCode: 400,
    message: 'Validation failed',
    errorSources,
  };
};
