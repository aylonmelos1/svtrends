export class AppError extends Error {
  readonly statusCode: number;
  readonly expose: boolean;

  constructor(message: string, statusCode = 500, expose = true) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.expose = expose;
  }
}

export class ConfigError extends AppError {
  constructor(message: string) {
    super(message, 500, false);
    this.name = "ConfigError";
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404, true);
    this.name = "NotFoundError";
  }
}
