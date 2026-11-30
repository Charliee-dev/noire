/**
 * Small, explicit input validators. Each method returns the cleaned value
 * or records a field error; `collect()` throws them as one 400 response
 * so the storefront can highlight every invalid field at once.
 */
const { badRequest } = require("./httpError");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDIAN_MOBILE = /^(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;
const PIN_CODE = /^[1-9]\d{5}$/;
const OBJECT_ID = /^[a-f\d]{24}$/i;

function createValidator() {
  const errors = {};

  const fail = (field, message) => {
    if (!errors[field]) errors[field] = message;
    return undefined;
  };

  return {
    string(value, field, { min = 1, max = 200, optional = false, label = field } = {}) {
      if (value === undefined || value === null || value === "") {
        return optional ? undefined : fail(field, `${label} is required.`);
      }
      if (typeof value !== "string") return fail(field, `${label} must be text.`);
      const trimmed = value.trim();
      if (!trimmed) return optional ? undefined : fail(field, `${label} is required.`);
      if (trimmed.length < min) return fail(field, `${label} must be at least ${min} characters.`);
      if (trimmed.length > max) return fail(field, `${label} must be at most ${max} characters.`);
      return trimmed;
    },

    email(value, field = "email") {
      const v = this.string(value, field, { max: 254, label: "Email" });
      if (v === undefined) return undefined;
      return EMAIL.test(v) ? v.toLowerCase() : fail(field, "Enter a valid email address, like name@example.com.");
    },

    password(value, field = "password") {
      if (typeof value !== "string" || value.length < 8) {
        return fail(field, "Password must be at least 8 characters.");
      }
      if (value.length > 128) return fail(field, "Password must be at most 128 characters.");
      if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
        return fail(field, "Password must include a letter and a number.");
      }
      return value;
    },

    /** Normalises any accepted Indian mobile format to "+91 98765 43210". */
    phone(value, field = "phone") {
      const v = this.string(value, field, { max: 20, label: "Phone" });
      if (v === undefined) return undefined;
      if (!INDIAN_MOBILE.test(v)) return fail(field, "Enter a 10-digit Indian mobile number.");
      const digits = v.replace(/\D/g, "").slice(-10);
      return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    },

    pinCode(value, field = "postalCode") {
      const v = this.string(value, field, { max: 6, label: "PIN code" });
      if (v === undefined) return undefined;
      return PIN_CODE.test(v) ? v : fail(field, "Enter a 6-digit PIN code.");
    },

    integer(value, field, { min, max, label = field } = {}) {
      const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      if (!Number.isInteger(n)) return fail(field, `${label} must be a whole number.`);
      if (min !== undefined && n < min) return fail(field, `${label} must be at least ${min}.`);
      if (max !== undefined && n > max) return fail(field, `${label} must be at most ${max}.`);
      return n;
    },

    objectId(value, field, label = field) {
      return typeof value === "string" && OBJECT_ID.test(value) ? value : fail(field, `${label} is invalid.`);
    },

    slug(value, field = "slug") {
      const v = this.string(value, field, { max: 80, label: "Slug" });
      if (v === undefined) return undefined;
      return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) ? v : fail(field, "Slug must be lowercase words joined by hyphens.");
    },

    oneOf(value, field, allowed, label = field) {
      return allowed.includes(value) ? value : fail(field, `${label} must be one of: ${allowed.join(", ")}.`);
    },

    address(value, prefix = "address") {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return fail(prefix, "Delivery address is required.");
      }
      return {
        name: this.string(value.name, `${prefix}.name`, { max: 80, label: "Full name" }),
        phone: this.phone(value.phone, `${prefix}.phone`),
        line1: this.string(value.line1, `${prefix}.line1`, { min: 3, max: 120, label: "Address" }),
        line2: this.string(value.line2, `${prefix}.line2`, { max: 120, optional: true, label: "Apartment" }),
        city: this.string(value.city, `${prefix}.city`, { max: 60, label: "City" }),
        state: this.string(value.state, `${prefix}.state`, { max: 60, label: "State" }),
        postalCode: this.pinCode(value.postalCode, `${prefix}.postalCode`),
      };
    },

    collect() {
      if (Object.keys(errors).length) {
        throw badRequest("Please check the highlighted fields.", errors);
      }
    },
  };
}

module.exports = { createValidator };
