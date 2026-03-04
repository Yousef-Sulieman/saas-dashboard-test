import { ALLOWED_COLUMNS, REQUIRED_COLUMNS, DENY_PATTERNS } from "./spec";

export function validateColumns(columns: string[]) {
  const errors: string[] = [];

  // denylist
  for (const col of columns) {
    for (const pattern of DENY_PATTERNS) {
      if (col.toLowerCase().includes(pattern)) {
        errors.push(`ERR_DENIED_COLUMN_PRESENT: ${col}`);
      }
    }
  }

  // required
  for (const req of REQUIRED_COLUMNS) {
    if (!columns.includes(req)) {
      errors.push(`ERR_MISSING_REQUIRED_COLUMN: ${req}`);
    }
  }

  // unknown
  for (const col of columns) {
    if (!ALLOWED_COLUMNS.includes(col)) {
      errors.push(`ERR_UNKNOWN_COLUMN: ${col}`);
    }
  }

  return errors;
}