/**
 * Simple SQL Expression Evaluator for TelliGenerator
 * Supports:
 * - CONCAT(a, b, ...)
 * - UPPER(str)
 * - LOWER(str)
 * - SUBSTR(str, start, length) - 1-based index
 * - YEAR(date_str)
 * - RANDOM_INT(min, max)
 * - SEQUENCE()
 * - Column names as variables (e.g. last_name)
 */

export function evaluateSqlFormula(
  formula: string,
  rowData: Record<string, any>,
  rowIndex: number
): string {
  if (!formula || typeof formula !== 'string') return '';

  let index = 0;

  // Helper to skip whitespace
  function skipWhitespace() {
    while (index < formula.length && /\s/.test(formula[index])) {
      index++;
    }
  }

  // Parse an expression
  function parseExpression(): any {
    skipWhitespace();
    if (index >= formula.length) return '';

    // Check for string literal
    if (formula[index] === "'") {
      index++; // consume opening quote
      let str = '';
      while (index < formula.length && formula[index] !== "'") {
        if (formula[index] === '\\' && index + 1 < formula.length) {
          index++;
        }
        str += formula[index];
        index++;
      }
      if (index < formula.length) index++; // consume closing quote
      return str;
    }

    // Check for numbers
    if (/[0-9-]/.test(formula[index])) {
      let numStr = '';
      while (index < formula.length && /[0-9.]/.test(formula[index])) {
        numStr += formula[index];
        index++;
      }
      return parseFloat(numStr);
    }

    // Check for function or identifier
    if (/[a-zA-Z_]/.test(formula[index])) {
      let identifier = '';
      while (index < formula.length && /[a-zA-Z0-9_]/.test(formula[index])) {
        identifier += formula[index];
        index++;
      }

      skipWhitespace();
      if (index < formula.length && formula[index] === '(') {
        // It's a function call!
        index++; // consume '('
        const args: any[] = [];
        
        skipWhitespace();
        if (index < formula.length && formula[index] === ')') {
          index++; // consume ')'
          return executeFunction(identifier, args);
        }

        while (index < formula.length) {
          args.push(parseExpression());
          skipWhitespace();
          if (index < formula.length && formula[index] === ',') {
            index++; // consume ','
          } else if (index < formula.length && formula[index] === ')') {
            index++; // consume ')'
            break;
          } else {
            // Error safety check
            index++;
          }
        }
        return executeFunction(identifier, args);
      } else {
        // It's a column identifier
        const val = rowData[identifier];
        return val !== undefined ? val : identifier;
      }
    }

    // Fallback/Safety: consume one character to avoid infinite loop
    const char = formula[index];
    index++;
    return char;
  }

  function executeFunction(name: string, args: any[]): any {
    const fnName = name.toUpperCase();
    switch (fnName) {
      case 'CONCAT':
        return args.map(arg => (arg === undefined || arg === null ? '' : String(arg))).join('');
      case 'UPPER':
        return String(args[0] || '').toUpperCase();
      case 'LOWER':
        return String(args[0] || '').toLowerCase();
      case 'SUBSTR': {
        const str = String(args[0] || '');
        // SQL SUBSTR is 1-based, handle default arguments
        const start = typeof args[1] === 'number' ? args[1] - 1 : 0;
        const len = typeof args[2] === 'number' ? args[2] : undefined;
        return len !== undefined ? str.substring(start, start + len) : str.substring(start);
      }
      case 'YEAR': {
        const val = args[0];
        if (!val) return '';
        try {
          const d = new Date(val);
          return isNaN(d.getTime()) ? '' : String(d.getFullYear());
        } catch {
          return '';
        }
      }
      case 'RANDOM_INT': {
        const min = typeof args[0] === 'number' ? args[0] : 1000;
        const max = typeof args[1] === 'number' ? args[1] : 9999;
        return String(Math.floor(Math.random() * (max - min + 1)) + min);
      }
      case 'SEQUENCE': {
        // Return 1-based index
        return String(rowIndex + 1);
      }
      default:
        return `${fnName}(${args.join(', ')})`;
    }
  }

  try {
    const result = parseExpression();
    // If there's leftover text, we might have multiple expressions, but we'll return the first parsed block
    return result === undefined || result === null ? '' : String(result);
  } catch (err) {
    console.error('SQL Formula evaluation error:', err);
    return `[ERROR: ${err instanceof Error ? err.message : 'Invalid SQL expression'}]`;
  }
}
