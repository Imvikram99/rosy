export class MetaSignatureVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaSignatureVerificationError";
  }
}

export class MetaPayloadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaPayloadValidationError";
  }
}

export class MetaUnsupportedPayloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetaUnsupportedPayloadError";
  }
}
