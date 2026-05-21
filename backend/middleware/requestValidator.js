import { HttpError } from "../utils/httpError.js";
import { isApiRequest } from "../utils/isApiRequest.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SKIP_UNKNOWN_KEYS = new Set(["_csrf"]);

const toBoolean = (value) => {
  if (typeof value === "boolean") return value;

  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;

  throw new Error("must be a valid boolean");
};

const coerceByType = (value, rule) => {
  if (value === null) {
    return value;
  }

  switch (rule.type) {
    case "string": {
      const stringValue = String(value);
      return rule.trim === false ? stringValue : stringValue.trim();
    }
    case "integer": {
      const numeric = Number.parseInt(value, 10);
      if (Number.isNaN(numeric)) {
        throw new Error("must be a valid integer");
      }
      return numeric;
    }
    case "number": {
      const numeric = Number.parseFloat(value);
      if (Number.isNaN(numeric)) {
        throw new Error("must be a valid number");
      }
      return numeric;
    }
    case "boolean":
      return toBoolean(value);
    default:
      return value;
  }
};

const validateField = ({ rule, fieldName, value, data, req, source }) => {
  let nextValue = value;

  if (nextValue === undefined || nextValue === "") {
    if (rule.required) {
      throw new Error(`${fieldName} is required`);
    }

    if (rule.default !== undefined) {
      return rule.default;
    }

    if (nextValue === "" && rule.nullable) {
      return null;
    }

    return undefined;
  }

  if (nextValue === null) {
    if (!rule.nullable) {
      throw new Error(`${fieldName} cannot be null`);
    }

    return null;
  }

  nextValue = coerceByType(nextValue, rule);

  if (rule.type === "string") {
    if (rule.minLength !== undefined && nextValue.length < rule.minLength) {
      throw new Error(`${fieldName} must be at least ${rule.minLength} characters`);
    }

    if (rule.maxLength !== undefined && nextValue.length > rule.maxLength) {
      throw new Error(`${fieldName} must be at most ${rule.maxLength} characters`);
    }

    if (rule.lowercase) {
      nextValue = nextValue.toLowerCase();
    }

    if (rule.uppercase) {
      nextValue = nextValue.toUpperCase();
    }

    if (rule.email && !EMAIL_REGEX.test(nextValue)) {
      throw new Error(`${fieldName} must be a valid email`);
    }

    if (rule.pattern && !rule.pattern.test(nextValue)) {
      throw new Error(rule.patternMessage || `${fieldName} format is invalid`);
    }
  }

  if ((rule.type === "integer" || rule.type === "number") && rule.min !== undefined && nextValue < rule.min) {
    throw new Error(`${fieldName} must be greater than or equal to ${rule.min}`);
  }

  if ((rule.type === "integer" || rule.type === "number") && rule.max !== undefined && nextValue > rule.max) {
    throw new Error(`${fieldName} must be less than or equal to ${rule.max}`);
  }

  if (rule.enum && !rule.enum.includes(nextValue)) {
    throw new Error(`${fieldName} must be one of: ${rule.enum.join(", ")}`);
  }

  if (rule.custom) {
    nextValue = rule.custom({
      value: nextValue,
      data,
      req,
      field: fieldName,
      source,
    });
  }

  return nextValue;
};

const resolveRedirectPath = (req, redirectTo) => {
  if (typeof redirectTo === "function") {
    return redirectTo(req);
  }

  if (typeof redirectTo === "string" && redirectTo.trim()) {
    return redirectTo;
  }

  return req.originalUrl;
};

const appendQueryMessage = (path, key, message) => {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${key}=${encodeURIComponent(message)}`;
};

export const validateRequest = ({
  source = "body",
  fields,
  allowUnknown = false,
  stripUnknown = true,
  mode = "auto",
  redirectTo,
  after,
}) => {
  if (!fields || typeof fields !== "object") {
    throw new Error("validateRequest requires a fields schema");
  }

  return (req, res, next) => {
    const rawPayload = req[source] && typeof req[source] === "object" ? req[source] : {};
    const payload = { ...rawPayload };
    delete payload._csrf;

    const errors = [];
    const sanitized = {};

    const unknownKeys = Object.keys(payload).filter(
      (key) => !Object.prototype.hasOwnProperty.call(fields, key) && !SKIP_UNKNOWN_KEYS.has(key),
    );

    if (unknownKeys.length && !allowUnknown) {
      errors.push(`unknown field(s): ${unknownKeys.join(", ")}`);
    }

    for (const [fieldName, rule] of Object.entries(fields)) {
      try {
        const candidateValue = Object.prototype.hasOwnProperty.call(payload, fieldName)
          ? payload[fieldName]
          : undefined;

        const validated = validateField({
          rule,
          fieldName,
          value: candidateValue,
          data: sanitized,
          req,
          source,
        });

        if (validated !== undefined) {
          sanitized[fieldName] = validated;
        }
      } catch (error) {
        errors.push(error.message || `${fieldName} is invalid`);
      }
    }

    if (!errors.length && typeof after === "function") {
      try {
        after({ req, data: sanitized, source });
      } catch (error) {
        errors.push(error.message || "request validation failed");
      }
    }

    if (errors.length) {
      const shouldUseWebMode = mode === "web" || (mode === "auto" && !isApiRequest(req));

      if (shouldUseWebMode) {
        const targetPath = resolveRedirectPath(req, redirectTo);
        return res.redirect(appendQueryMessage(targetPath, "error", errors[0]));
      }

      return next(new HttpError(400, errors[0], { details: errors }));
    }

    Object.assign(
      req[source],
      stripUnknown ? sanitized : { ...payload, ...sanitized },
    );

    return next();
  };
};
