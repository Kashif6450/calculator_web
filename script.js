const expressionElement = document.querySelector("#expression");
const resultElement = document.querySelector("#result");
const keys = document.querySelector(".keys");
const scientificKeys = document.querySelector(".scientific-keys");
const calculatorCategory = document.querySelector("#calculator-category");
const mathToolMenu = document.querySelector("#math-tool-menu");
const mathTool = document.querySelector("#math-tool");
const calculatorMode = document.querySelector("#calculator-mode");
const mathModeControls = document.querySelector("#math-mode-controls");
const fitnessToolMenu = document.querySelector("#fitness-tool-menu");
const fitnessTool = document.querySelector("#fitness-tool");
const miscToolMenu = document.querySelector("#misc-tool-menu");
const miscTool = document.querySelector("#misc-tool");
const financialToolMenu = document.querySelector("#financial-tool-menu");
const financialTool = document.querySelector("#financial-tool");
const angleMode = document.querySelector("#angle-mode");
const mathCalculator = document.querySelector("#math-calculator");
const algebraCalculator = document.querySelector("#algebra-calculator");
const calculusCalculator = document.querySelector("#calculus-calculator");
const trigonometryCalculator = document.querySelector("#trigonometry-calculator");
const shapeCalculator = document.querySelector("#shape-calculator");
const graphingCalculator = document.querySelector("#graphing-calculator");
const toolPlaceholder = document.querySelector("#tool-placeholder");
const ageCalculator = document.querySelector("#age-calculator");
const bmiCalculator = document.querySelector("#bmi-calculator");
const bodyFatCalculator = document.querySelector("#body-fat-calculator");
const memoryIndicator = document.querySelector("#memory-indicator");
const themeDialog = document.querySelector("#theme-dialog");
const settingsDialog = document.querySelector("#settings-dialog");
const themeStatus = document.querySelector("#theme-status");
const settingsStatus = document.querySelector("#settings-status");
const modeToggle = document.querySelector("#mode-toggle");

let expression = "";
let justCalculated = false;
let useDegrees = true;
let memoryValue = 0;
let hasMemory = false;

const preferenceDefaults = {
  mode: "dark",
  theme: "classic",
  font: "system",
  buttonStyle: "default",
  caseStyle: "glass",
  background: "theme",
  buttonShape: "rounded",
  display: "natural",
};

const preferenceChoices = {
  mode: ["dark", "light"],
  theme: ["classic", "cyber", "wood"],
  font: ["system", "rounded", "serif", "mono"],
  buttonStyle: ["default", "gradient", "neon", "wood"],
  caseStyle: ["glass", "solid", "outlined"],
  background: ["theme", "plain", "pattern"],
  buttonShape: ["rounded", "square", "pill"],
  display: ["natural", "seven-segment"],
};

// Preferences are stored separately so each appearance option can be changed independently.
const preferences = loadPreferences();

const operatorSymbols = {
  "+": "+",
  "-": "-",
  "*": "×",
  "/": "÷",
  "%": "%",
  "^": "^",
};

function formatExpression(value) {
  return value.replace(/%\*/g, "%").replace(/[+\-*/%^]/g, (operator) => operatorSymbols[operator]);
}

function loadPreferences() {
  let saved = {};
  try {
    const stored = localStorage.getItem("calculator-preferences");
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) saved = parsed;
    }
  } catch {
    settingsStatus.textContent = "Saved settings could not be loaded.";
  }

  return Object.fromEntries(
    Object.entries(preferenceDefaults).map(([key, fallback]) => [
      key,
      preferenceChoices[key].includes(saved[key]) ? saved[key] : fallback,
    ]),
  );
}

function applyPreferences() {
  for (const [key, value] of Object.entries(preferences)) {
    document.body.dataset[key] = value;
  }

  modeToggle.textContent = preferences.mode === "dark" ? "Dark" : "Light";
  modeToggle.setAttribute(
    "aria-label",
    `Switch to ${preferences.mode === "dark" ? "light" : "dark"} mode`,
  );

  for (const select of document.querySelectorAll("[data-setting]")) {
    select.value = preferences[select.dataset.setting];
  }
  setDisplayResult(resultElement.getAttribute("aria-label") || resultElement.textContent || "0");
}

function savePreferences(statusElement) {
  applyPreferences();
  try {
    localStorage.setItem("calculator-preferences", JSON.stringify(preferences));
    statusElement.textContent = "Changes saved.";
  } catch {
    statusElement.textContent = "Changes apply now but could not be saved.";
  }
}

function closeOpenParentheses(value) {
  let depth = 0;
  for (const character of value) {
    if (character === "(") depth += 1;
    if (character === ")") depth -= 1;
    if (depth < 0) throw new Error("Unexpected closing parenthesis");
  }
  return value + ")".repeat(depth);
}

// This parser keeps evaluation limited to calculator tokens instead of executing input as code.
function calculate(source, variableValue) {
  source = closeOpenParentheses(source);
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z][a-z0-9]*|[(),+\-*/^%!]/gi) || [];
  const compactSource = source.replace(/\s/g, "");
  if (!compactSource || tokens.join("") !== compactSource) throw new Error("Invalid expression");

  let position = 0;
  const peek = () => tokens[position];
  const consume = () => tokens[position++];
  const isImplicitStart = (token) => token === "(" || /^[a-z][a-z0-9]*$/i.test(token || "");

  function primary() {
    const token = consume();
    if (token === undefined) throw new Error("Incomplete expression");

    if (token === "(") {
      const grouped = additive();
      if (consume() !== ")") throw new Error("Unclosed parenthesis");
      return grouped;
    }

    if (/^\d/i.test(token) || token.startsWith(".")) {
      const number = Number(token);
      if (!Number.isFinite(number)) throw new Error("Invalid number");
      return { value: number, isPercent: false };
    }

    if (/^[a-z][a-z0-9]*$/i.test(token)) {
      if (token.toLowerCase() === "x") {
        if (!Number.isFinite(variableValue)) throw new Error("Provide a value for x");
        return { value: variableValue, isPercent: false };
      }
      if (token.toLowerCase() === "pi") return { value: Math.PI, isPercent: false };
      if (token.toLowerCase() === "e") return { value: Math.E, isPercent: false };

      if (consume() !== "(") throw new Error("Function requires parentheses");
      const argument = additive().value;
      const secondArgument = peek() === "," ? (consume(), additive().value) : undefined;
      if (consume() !== ")") throw new Error("Unclosed function");
      if (secondArgument !== undefined && !["logbase", "root"].includes(token.toLowerCase())) {
        throw new Error("This function accepts one argument");
      }
      const angle = useDegrees ? (argument * Math.PI) / 180 : argument;
      let value;

      switch (token.toLowerCase()) {
        case "sin": value = Math.sin(angle); break;
        case "cos": value = Math.cos(angle); break;
        case "tan":
          if (Math.abs(Math.cos(angle)) < 1e-14) throw new Error("Undefined tangent");
          value = Math.tan(angle);
          break;
        case "asin":
          value = Math.asin(argument);
          if (useDegrees) value = (value * 180) / Math.PI;
          break;
        case "acos":
          value = Math.acos(argument);
          if (useDegrees) value = (value * 180) / Math.PI;
          break;
        case "atan":
          value = Math.atan(argument);
          if (useDegrees) value = (value * 180) / Math.PI;
          break;
        case "sqrt":
          if (argument < 0) throw new Error("Invalid square root");
          value = Math.sqrt(argument);
          break;
        case "invsqrt":
          if (argument <= 0) throw new Error("Invalid inverse square root");
          value = 1 / Math.sqrt(argument);
          break;
        case "ln":
          if (argument <= 0) throw new Error("Invalid logarithm");
          value = Math.log(argument);
          break;
        case "log":
          if (argument <= 0) throw new Error("Invalid logarithm");
          value = Math.log10(argument);
          break;
        case "exp": value = Math.exp(argument); break;
        case "pow10": value = 10 ** argument; break;
        case "logbase":
          if (argument <= 0 || secondArgument === undefined || secondArgument <= 0 || secondArgument === 1) {
            throw new Error("Logarithm needs a positive value and a positive base other than 1");
          }
          value = Math.log(argument) / Math.log(secondArgument);
          break;
        case "root":
          if (secondArgument === undefined || secondArgument === 0) {
            throw new Error("Root needs a non-zero index");
          }
          if (argument < 0) {
            if (!Number.isInteger(secondArgument) || Math.abs(secondArgument % 2) !== 1) {
              throw new Error("A negative number needs an odd integer root");
            }
            value = -(Math.abs(argument) ** (1 / secondArgument));
          } else {
            value = argument ** (1 / secondArgument);
          }
          break;
        default: throw new Error("Unknown function");
      }

      return { value: Math.abs(value) < 1e-14 ? 0 : value, isPercent: false };
    }

    throw new Error("Invalid expression");
  }

  function postfix() {
    let result = primary();
    while (peek() === "%" || peek() === "!") {
      const operator = consume();
      if (operator === "%") {
        result = { value: result.value / 100, isPercent: true };
      } else {
        if (!Number.isInteger(result.value) || result.value < 0 || result.value > 170) {
          throw new Error("Factorial requires an integer from 0 to 170");
        }
        let factorial = 1;
        for (let factor = 2; factor <= result.value; factor += 1) factorial *= factor;
        result = { value: factorial, isPercent: false };
      }
    }
    return result;
  }

  function power() {
    const left = postfix();
    if (peek() !== "^") return left;
    consume();
    return { value: left.value ** unary().value, isPercent: false };
  }

  function unary() {
    if (peek() === "+") {
      consume();
      return unary();
    }
    if (peek() === "-") {
      consume();
      return { value: -unary().value, isPercent: false };
    }
    return power();
  }

  function multiplicative() {
    let result = unary();
    while (
      peek() === "*" ||
      peek() === "/" ||
      isImplicitStart(peek()) ||
      (result.isPercent && /^\d/.test(peek() || ""))
    ) {
      const operator = peek() === "*" || peek() === "/" ? consume() : "*";
      const right = unary();
      if (operator === "/" && right.value === 0) throw new Error("Cannot divide by zero");
      result = {
        value: operator === "*" ? result.value * right.value : result.value / right.value,
        isPercent: false,
      };
    }
    return result;
  }

  function additive() {
    let result = multiplicative();
    while (peek() === "+" || peek() === "-") {
      const operator = consume();
      const right = multiplicative();
      const amount = right.isPercent ? result.value * right.value : right.value;
      result = {
        value: operator === "+" ? result.value + amount : result.value - amount,
        isPercent: false,
      };
    }
    return result;
  }

  const result = additive().value;
  if (position !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid result");
  return Number.parseFloat(result.toPrecision(14)).toString();
}

function setDisplayResult(value) {
  resultElement.setAttribute("aria-label", value);
  resultElement.classList.toggle("seven-segment-display", preferences.display === "seven-segment");

  if (preferences.display !== "seven-segment") {
    resultElement.textContent = value;
    return;
  }

  const segmentsByCharacter = {
    "0": "abcdef",
    "1": "bc",
    "2": "abdeg",
    "3": "abcdg",
    "4": "bcfg",
    "5": "acdfg",
    "6": "acdefg",
    "7": "abc",
    "8": "abcdefg",
    "9": "abcdfg",
    "-": "g",
    "+": "g",
    e: "adefg",
    r: "eg",
    o: "cdeg",
  };
  const characters = [];

  for (const character of value.toLowerCase()) {
    if (character === ".") {
      const decimal = document.createElement("span");
      decimal.className = "segment-decimal";
      decimal.setAttribute("aria-hidden", "true");
      characters.push(decimal);
      continue;
    }

    if (character === " ") {
      const spacer = document.createElement("span");
      spacer.className = "segment-spacer";
      characters.push(spacer);
      continue;
    }

    const digit = document.createElement("span");
    digit.className = "segment-character";
    digit.dataset.character = character;
    digit.setAttribute("aria-hidden", "true");
    for (const segmentName of "abcdefg") {
      const segment = document.createElement("i");
      segment.className = `segment segment-${segmentName}`;
      if (segmentsByCharacter[character]?.includes(segmentName)) {
        segment.classList.add("is-active");
      }
      digit.append(segment);
    }
    characters.push(digit);
  }

  resultElement.replaceChildren(...characters);
}

function updateDisplay() {
  expressionElement.textContent = formatExpression(expression) || "\u00a0";

  if (!expression) {
    setDisplayResult("0");
    return;
  }

  try {
    if (/[\d)!%]$/.test(expression)) setDisplayResult(calculate(expression));
  } catch {
    setDisplayResult("Error");
  }
}

function insertValue(value) {
  if (justCalculated) {
    expression = /^(?:[+\-*/%^!)]|$)/.test(value) ? expression : "";
    justCalculated = false;
  }

  const isPostfix = value === "%" || value === "!";
  const isOperator = /^[+\-*/^]$/.test(value);
  if (isPostfix) {
    if (!/[\d)!%]$/.test(expression)) return;
    expression += value;
    updateDisplay();
    return;
  }
  if (isOperator && !expression && value !== "-") return;
  if (isOperator && /[+\-*/^]$/.test(expression) && value !== "-") {
    expression = expression.slice(0, -1);
  }

  if (/^(?:[a-z]+\(|\()$/i.test(value) && /[\d)!%]$/.test(expression)) {
    expression += "*";
  } else if (/^[\d.]$/.test(value) && /(?:\)|!|%|pi|e)$/i.test(expression)) {
    expression += "*";
  }
  if (value === "." && /(?:^|[+\-*/^(])$/.test(expression)) {
    expression += "0";
  }
  if (value === "." && expression.split(/[+\-*/^()%]/).pop().includes(".")) return;

  expression += value;
  updateDisplay();
}

function clear() {
  expression = "";
  justCalculated = false;
  updateDisplay();
}

function backspace() {
  expression = expression.slice(0, -1);
  justCalculated = false;
  updateDisplay();
}

function applyUnaryAction(action) {
  if (!/(?:[\d)!%]|pi|e)$/i.test(expression)) return;

  expression = action === "square" ? `(${expression})^2` : `1/(${expression})`;
  justCalculated = false;
  updateDisplay();
}

function applyFunction(name) {
  if (/(?:[\d)!%]|pi|e)$/i.test(expression)) {
    expression = `${name}(${expression})`;
  } else {
    expression += `${name}(`;
  }
  justCalculated = false;
  updateDisplay();
}

function applyTwoArgumentFunction(name) {
  if (/(?:[\d)!%]|pi|e)$/i.test(expression)) {
    expression = `${name}(${expression},`;
  } else {
    expression += `${name}(`;
  }
  justCalculated = false;
  updateDisplay();
}

// Memory operations use the current displayed calculation and can be recalled into an expression.
function useMemory(action) {
  if (action === "memory-clear") {
    memoryValue = 0;
    hasMemory = false;
  } else if (action === "memory-recall") {
    const value = memoryValue.toString();
    if (justCalculated || !expression || /[+\-*/^(,]$/.test(expression)) {
      expression = justCalculated || !expression ? value : expression + value;
    } else {
      expression = value;
    }
    justCalculated = false;
    updateDisplay();
  } else {
    try {
      const value = Number(calculate(expression || "0"));
      memoryValue += action === "memory-add" ? value : -value;
      hasMemory = true;
    } catch {
      settingsStatus.textContent = "Memory could not store an invalid calculation.";
    }
  }

  memoryIndicator.hidden = !hasMemory;
  memoryIndicator.title = hasMemory ? `Memory: ${memoryValue}` : "";
}

function dateAtMonthOffset(date, monthOffset) {
  const monthIndex = date.getMonth() + monthOffset;
  const year = date.getFullYear() + Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  const day = Math.min(date.getDate(), new Date(year, month + 1, 0).getDate());
  return new Date(year, month, day);
}

function calculateAge() {
  const ageResult = document.querySelector("#age-result");
  const birthValue = document.querySelector("#birth-date").value;
  if (!birthValue) {
    ageResult.textContent = "Please enter your date of birth.";
    return;
  }

  const [year, month, day] = birthValue.split("-").map(Number);
  const birthDate = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (birthDate > today) {
    ageResult.textContent = "Date of birth cannot be in the future.";
    return;
  }

  let years = today.getFullYear() - birthDate.getFullYear();
  while (dateAtMonthOffset(birthDate, (years + 1) * 12) <= today) years += 1;
  while (dateAtMonthOffset(birthDate, years * 12) > today) years -= 1;

  let months = 0;
  while (months < 11 && dateAtMonthOffset(birthDate, years * 12 + months + 1) <= today) {
    months += 1;
  }

  const lastBirthday = dateAtMonthOffset(birthDate, years * 12 + months);
  const utcToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const utcLastBirthday = Date.UTC(lastBirthday.getFullYear(), lastBirthday.getMonth(), lastBirthday.getDate());
  const days = Math.floor((utcToday - utcLastBirthday) / 86400000);
  ageResult.textContent = `${years} years, ${months} months, ${days} days`;
}

function calculateBmi() {
  const weightInput = document.querySelector("#weight-kg");
  const heightInput = document.querySelector("#height-cm");
  const bmiResult = document.querySelector("#bmi-result");
  if (!weightInput.value || !heightInput.value || !weightInput.validity.valid || !heightInput.validity.valid) {
    bmiResult.textContent = "Enter a weight from 1–500 kg and a height from 50–300 cm.";
    return;
  }

  const bmi = Number(weightInput.value) / (Number(heightInput.value) / 100) ** 2;
  const category = bmi < 18.5 ? "Underweight" : bmi < 25 ? "Normal weight" : bmi < 30 ? "Overweight" : "Obesity range";
  bmiResult.textContent = `BMI: ${bmi.toFixed(1)} — ${category}`;
}

function updateBodyFatFields() {
  const femaleFormula = document.querySelector("#bodyfat-sex").value === "female";
  const hipField = document.querySelector("#bodyfat-hip-field");
  const hipInput = document.querySelector("#bodyfat-hip");
  hipField.hidden = !femaleFormula;
  hipInput.disabled = !femaleFormula;
  hipInput.required = femaleFormula;
}

function calculateBodyFat() {
  const sex = document.querySelector("#bodyfat-sex").value;
  const heightInput = document.querySelector("#bodyfat-height");
  const waistInput = document.querySelector("#bodyfat-waist");
  const neckInput = document.querySelector("#bodyfat-neck");
  const hipInput = document.querySelector("#bodyfat-hip");
  const result = document.querySelector("#bodyfat-result");
  const inputs = sex === "female"
    ? [heightInput, waistInput, neckInput, hipInput]
    : [heightInput, waistInput, neckInput];

  if (inputs.some((input) => !input.value || !input.validity.valid)) {
    result.textContent = "Enter valid height and circumference measurements.";
    return;
  }

  const inches = (input) => Number(input.value) / 2.54;
  const height = inches(heightInput);
  const waist = inches(waistInput);
  const neck = inches(neckInput);
  // The U.S. Navy equations use inches, so convert the entered metric measurements first.
  const circumference = sex === "female" ? waist + inches(hipInput) - neck : waist - neck;
  if (circumference <= 0) {
    result.textContent = "Check that waist and hip measurements exceed the neck measurement.";
    return;
  }

  const bodyFat = sex === "female"
    ? 163.205 * Math.log10(circumference) - 97.684 * Math.log10(height) - 78.387
    : 86.01 * Math.log10(circumference) - 70.041 * Math.log10(height) + 36.76;
  if (!Number.isFinite(bodyFat) || bodyFat < 0 || bodyFat > 75) {
    result.textContent = "These measurements are outside the supported range.";
    return;
  }

  result.textContent = `Estimated body fat: ${bodyFat.toFixed(1)}%`;
}

function trimPolynomial(coefficients) {
  const result = [...coefficients];
  const tolerance = Number.EPSILON * 16 * Math.max(0, ...result.map(Math.abs));
  while (result.length > 1 && Math.abs(result[result.length - 1]) <= tolerance) result.pop();
  return result;
}

function addPolynomials(left, right, rightScale = 1) {
  return trimPolynomial(
    Array.from(
      { length: Math.max(left.length, right.length) },
      (_, index) => (left[index] || 0) + rightScale * (right[index] || 0),
    ),
  );
}

function multiplyPolynomials(left, right) {
  const result = Array(left.length + right.length - 1).fill(0);
  left.forEach((leftValue, leftIndex) => {
    right.forEach((rightValue, rightIndex) => {
      result[leftIndex + rightIndex] += leftValue * rightValue;
    });
  });
  const trimmed = trimPolynomial(result);
  if (trimmed.length > 5 || trimmed.some((coefficient) => !Number.isFinite(coefficient))) {
    throw new Error("The equation must have a finite degree no greater than 4");
  }
  return trimmed;
}

function parsePolynomial(source) {
  const compactSource = source.replace(/\s/g, "");
  const tokens = compactSource.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+\-]?\d+)?|x|[()+\-*/^]/gi) || [];
  if (!compactSource || tokens.join("") !== compactSource) throw new Error("Use only numbers, x, and polynomial operators");

  let position = 0;
  const peek = () => tokens[position];
  const consume = () => tokens[position++];

  function primary() {
    const token = consume();
    if (token === "(") {
      const result = additive();
      if (consume() !== ")") throw new Error("Unclosed parenthesis");
      return result;
    }
    if (token?.toLowerCase() === "x") return [0, 1];
    if (/^(?:\d|\.)/.test(token || "")) {
      const number = Number(token);
      if (!Number.isFinite(number)) throw new Error("Invalid number");
      return [number];
    }
    throw new Error("Incomplete equation");
  }

  function power() {
    const base = primary();
    if (peek() !== "^") return base;
    consume();
    const exponent = unary();
    if (exponent.length !== 1 || !Number.isInteger(exponent[0]) || exponent[0] < 0 || exponent[0] > 4) {
      throw new Error("Polynomial powers must be whole numbers from 0 to 4");
    }
    let result = [1];
    for (let count = 0; count < exponent[0]; count += 1) result = multiplyPolynomials(result, base);
    return result;
  }

  function unary() {
    if (peek() === "+") {
      consume();
      return unary();
    }
    if (peek() === "-") {
      consume();
      return unary().map((coefficient) => -coefficient);
    }
    return power();
  }

  function multiplicative() {
    let result = unary();
    while (peek() === "*" || peek() === "/" || peek() === "(" || peek()?.toLowerCase() === "x") {
      const operator = peek() === "*" || peek() === "/" ? consume() : "*";
      const right = unary();
      if (operator === "/") {
        if (right.length !== 1 || right[0] === 0) throw new Error("Division is allowed only by a non-zero constant");
        result = result.map((coefficient) => coefficient / right[0]);
      } else {
        result = multiplyPolynomials(result, right);
      }
    }
    return result;
  }

  function additive() {
    let result = multiplicative();
    while (peek() === "+" || peek() === "-") {
      const operator = consume();
      result = addPolynomials(result, multiplicative(), operator === "+" ? 1 : -1);
    }
    return result;
  }

  const result = additive();
  if (position !== tokens.length || result.some((coefficient) => !Number.isFinite(coefficient))) {
    throw new Error("Invalid polynomial expression");
  }
  return trimPolynomial(result);
}

function evaluatePolynomial(coefficients, x) {
  return coefficients.reduceRight((result, coefficient) => result * x + coefficient, 0);
}

function polynomialTolerance(coefficients, x) {
  const scale = coefficients.reduce(
    (sum, coefficient, power) => sum + Math.abs(coefficient) * Math.max(1, Math.abs(x)) ** power,
    0,
  );
  return 1e-14 * Math.max(1, scale);
}

function solvePolynomial(coefficients) {
  let polynomial = trimPolynomial(coefficients);
  const magnitude = Math.max(...polynomial.map(Math.abs));
  if (magnitude === 0) throw new Error("Every real number is a solution");
  polynomial = trimPolynomial(polynomial.map((coefficient) => coefficient / magnitude));
  const degree = polynomial.length - 1;
  if (degree === 0) {
    return [];
  }
  if (degree === 1) return [-polynomial[0] / polynomial[1]];

  // Critical points partition the polynomial into monotonic intervals and reveal repeated roots.
  const derivative = polynomial.slice(1).map((coefficient, power) => coefficient * (power + 1));
  const criticalPoints = solvePolynomial(derivative).filter(Number.isFinite);
  const leading = Math.abs(polynomial[degree]);
  const bound = 1 + Math.max(...polynomial.slice(0, degree).map((coefficient) => Math.abs(coefficient) / leading));
  if (!Number.isFinite(bound)) throw new Error("Unable to find finite real roots for these coefficients");
  const points = [-bound, ...criticalPoints.filter((point) => point > -bound && point < bound), bound]
    .sort((left, right) => left - right);
  const roots = [];
  const addRoot = (root) => {
    if (Number.isFinite(root) && !roots.some((existing) => Math.abs(existing - root) < 1e-8 * Math.max(1, Math.abs(root)))) {
      roots.push(root);
    }
  };

  points.forEach((point) => {
    if (Math.abs(evaluatePolynomial(polynomial, point)) <= polynomialTolerance(polynomial, point)) addRoot(point);
  });

  for (let index = 0; index < points.length - 1; index += 1) {
    let left = points[index];
    let right = points[index + 1];
    let leftValue = evaluatePolynomial(polynomial, left);
    let rightValue = evaluatePolynomial(polynomial, right);
    if (Math.abs(leftValue) <= polynomialTolerance(polynomial, left)
      || Math.abs(rightValue) <= polynomialTolerance(polynomial, right)) continue;
    if (!Number.isFinite(leftValue) || !Number.isFinite(rightValue) || Math.sign(leftValue) === Math.sign(rightValue)) continue;

    for (let iteration = 0; iteration < 120; iteration += 1) {
      const middle = (left + right) / 2;
      const middleValue = evaluatePolynomial(polynomial, middle);
      if (Math.abs(middleValue) <= polynomialTolerance(polynomial, middle) || right - left < 1e-12) {
        left = middle;
        right = middle;
        break;
      }
      if (Math.sign(middleValue) === Math.sign(leftValue)) {
        left = middle;
        leftValue = middleValue;
      } else {
        right = middle;
        rightValue = middleValue;
      }
    }
    addRoot((left + right) / 2);
  }

  return roots.sort((left, right) => left - right);
}

function solveAlgebraEquation() {
  const result = document.querySelector("#algebra-result");
  try {
    const equation = document.querySelector("#algebra-equation").value;
    const sides = equation.split("=");
    if (sides.length > 2 || sides.some((side) => !side.trim())) {
      throw new Error("Enter one equation, such as x^2 - 5x + 6 = 0");
    }
    const left = parsePolynomial(sides[0]);
    const right = sides.length === 2 ? parsePolynomial(sides[1]) : [0];
    const polynomial = addPolynomials(left, right, -1);
    const roots = solvePolynomial(polynomial);
    if (!roots.length) {
      result.textContent = "No real solutions.";
      return;
    }
    result.textContent = `Real solution${roots.length === 1 ? "" : "s"}: ${roots
      .map((root) => Number.parseFloat(root.toPrecision(10)).toString())
      .join(", ")}`;
  } catch (error) {
    result.textContent = error.message;
  }
}

function evaluateInRadians(source, x) {
  const previousAngleMode = useDegrees;
  useDegrees = false;
  try {
    return Number(calculate(source, x));
  } finally {
    useDegrees = previousAngleMode;
  }
}

function calculateDerivative() {
  const result = document.querySelector("#calculus-result");
  const expressionInput = document.querySelector("#calculus-expression");
  const xInput = document.querySelector("#calculus-x");
  if (!expressionInput.value.trim() || !xInput.value || !xInput.validity.valid) {
    result.textContent = "Enter a function and a valid x value.";
    return;
  }

  const x = xInput.valueAsNumber;
  const step = 1e-5 * Math.max(1, Math.abs(x));
  try {
    const derivative = (evaluateInRadians(expressionInput.value, x + step)
      - evaluateInRadians(expressionInput.value, x - step)) / (2 * step);
    if (!Number.isFinite(derivative)) throw new Error("The derivative is not finite at this x value");
    result.textContent = `f'(${x}) ≈ ${Number.parseFloat(derivative.toPrecision(10))}`;
  } catch (error) {
    result.textContent = error.message;
  }
}

function calculateIntegral() {
  const result = document.querySelector("#calculus-result");
  const expressionInput = document.querySelector("#calculus-expression");
  const lowerInput = document.querySelector("#integral-lower");
  const upperInput = document.querySelector("#integral-upper");
  if (!expressionInput.value.trim() || !lowerInput.value || !upperInput.value
    || !lowerInput.validity.valid || !upperInput.validity.valid) {
    result.textContent = "Enter a function and valid lower and upper bounds.";
    return;
  }

  const lower = lowerInput.valueAsNumber;
  const upper = upperInput.valueAsNumber;
  const intervals = 1000;
  // Composite Simpson's rule gives a stable numerical estimate for smooth functions.
  const step = (upper - lower) / intervals;
  try {
    let total = evaluateInRadians(expressionInput.value, lower) + evaluateInRadians(expressionInput.value, upper);
    for (let index = 1; index < intervals; index += 1) {
      const value = evaluateInRadians(expressionInput.value, lower + step * index);
      total += (index % 2 === 0 ? 2 : 4) * value;
    }
    const integral = (step * total) / 3;
    if (!Number.isFinite(integral)) throw new Error("The integral is not finite over this interval");
    result.textContent = `∫ from ${lower} to ${upper} f(x) dx ≈ ${Number.parseFloat(integral.toPrecision(10))}`;
  } catch (error) {
    result.textContent = error.message;
  }
}

function calculateTrigonometry() {
  const result = document.querySelector("#trig-result");
  const functionName = document.querySelector("#trig-function").value;
  const valueInput = document.querySelector("#trig-angle");
  const unit = document.querySelector("#trig-unit").value;
  if (!valueInput.value || !valueInput.validity.valid) {
    result.textContent = "Enter a valid angle or value.";
    return;
  }

  const value = valueInput.valueAsNumber;
  const angle = unit === "degrees" ? (value * Math.PI) / 180 : value;
  let answer;
  if (functionName === "asin" || functionName === "acos" || functionName === "atan") {
    if ((functionName !== "atan") && (value < -1 || value > 1)) {
      result.textContent = "Inverse sine and cosine require a value from -1 to 1.";
      return;
    }
    answer = Math[functionName](value);
    if (unit === "degrees") answer = (answer * 180) / Math.PI;
  } else {
    if (functionName === "tan" && Math.abs(Math.cos(angle)) < 1e-14) {
      result.textContent = "Tangent is undefined at this angle.";
      return;
    }
    answer = Math[functionName](angle);
    if (Math.abs(answer) < 1e-14) answer = 0;
  }
  const unitSuffix = functionName.startsWith("a") ? ` ${unit}` : "";
  result.textContent = `${functionName}(${value}) = ${Number.parseFloat(answer.toPrecision(12))}${unitSuffix}`;
}

const shapeDefinitions = {
  circle: { labels: ["Radius"], dimensions: 1 },
  rectangle: { labels: ["Length", "Width"], dimensions: 2 },
  square: { labels: ["Side"], dimensions: 1 },
  triangle: { labels: ["Base", "Height"], dimensions: 2 },
  sphere: { labels: ["Radius"], dimensions: 1 },
  cube: { labels: ["Side"], dimensions: 1 },
  "rectangular-prism": { labels: ["Length", "Width", "Height"], dimensions: 3 },
  cylinder: { labels: ["Radius", "Height"], dimensions: 2 },
  cone: { labels: ["Radius", "Height"], dimensions: 2 },
};

function updateShapeFields() {
  const definition = shapeDefinitions[document.querySelector("#shape-type").value];
  ["a", "b", "c"].forEach((name, index) => {
    const field = document.querySelector(`#shape-field-${name}`);
    const input = document.querySelector(`#shape-${name}`);
    const visible = index < definition.dimensions;
    field.hidden = !visible;
    input.disabled = !visible;
    input.required = visible;
    if (visible) field.firstChild.textContent = `${definition.labels[index]}\n          `;
  });
}

function calculateShape() {
  const result = document.querySelector("#shape-result");
  const shape = document.querySelector("#shape-type").value;
  const definition = shapeDefinitions[shape];
  const dimensions = ["a", "b", "c"].slice(0, definition.dimensions)
    .map((name) => document.querySelector(`#shape-${name}`));
  if (dimensions.some((input) => !input.value || !input.validity.valid || input.valueAsNumber <= 0)) {
    result.textContent = "Enter a positive value for every required dimension.";
    return;
  }

  const [a, b, c] = dimensions.map((input) => input.valueAsNumber);
  const outputs = {
    circle: [`Area: ${Math.PI * a ** 2}`, `Circumference: ${2 * Math.PI * a}`],
    rectangle: [`Area: ${a * b}`, `Perimeter: ${2 * (a + b)}`],
    square: [`Area: ${a ** 2}`, `Perimeter: ${4 * a}`],
    triangle: [`Area: ${(a * b) / 2}`],
    sphere: [`Surface area: ${4 * Math.PI * a ** 2}`, `Volume: ${(4 * Math.PI * a ** 3) / 3}`],
    cube: [`Surface area: ${6 * a ** 2}`, `Volume: ${a ** 3}`],
    "rectangular-prism": [`Surface area: ${2 * (a * b + a * c + b * c)}`, `Volume: ${a * b * c}`],
    cylinder: [`Surface area: ${2 * Math.PI * a * (a + b)}`, `Volume: ${Math.PI * a ** 2 * b}`],
    cone: [
      `Surface area: ${Math.PI * a * (a + Math.sqrt(a ** 2 + b ** 2))}`,
      `Volume: ${(Math.PI * a ** 2 * b) / 3}`,
    ],
  }[shape];
  result.textContent = outputs.map((output) => {
    const [label, value] = output.split(": ");
    return `${label}: ${Number.parseFloat(Number(value).toPrecision(10))} ${label.toLowerCase().includes("area") ? "square units" : label.toLowerCase().includes("volume") ? "cubic units" : "units"}`;
  }).join(" · ");
}

function plotGraph() {
  const result = document.querySelector("#graph-result");
  const canvas = document.querySelector("#graph-canvas");
  const expressionInput = document.querySelector("#graph-expression");
  const rangeInputs = ["x-min", "x-max", "y-min", "y-max"].map((name) => document.querySelector(`#graph-${name}`));
  if (!expressionInput.value.trim() || rangeInputs.some((input) => !input.value || !input.validity.valid)) {
    result.textContent = "Enter a function and valid graph bounds.";
    return;
  }

  const [xMin, xMax, yMin, yMax] = rangeInputs.map((input) => input.valueAsNumber);
  if (xMin >= xMax || yMin >= yMax) {
    result.textContent = "Each minimum must be less than its maximum.";
    return;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    result.textContent = "This browser cannot draw the graph.";
    return;
  }
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const pixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.scale(pixelRatio, pixelRatio);

  const styles = getComputedStyle(document.body);
  const borderColor = styles.getPropertyValue("--surface-border");
  const textColor = styles.getPropertyValue("--muted-color");
  const xPosition = (x) => ((x - xMin) / (xMax - xMin)) * width;
  const yPosition = (y) => height - ((y - yMin) / (yMax - yMin)) * height;
  context.clearRect(0, 0, width, height);
  context.strokeStyle = borderColor;
  context.lineWidth = 1;
  context.beginPath();
  for (let index = 0; index <= 10; index += 1) {
    const x = (width * index) / 10;
    const y = (height * index) / 10;
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();

  context.strokeStyle = textColor;
  context.lineWidth = 1.5;
  context.beginPath();
  if (xMin <= 0 && xMax >= 0) {
    context.moveTo(xPosition(0), 0);
    context.lineTo(xPosition(0), height);
  }
  if (yMin <= 0 && yMax >= 0) {
    context.moveTo(0, yPosition(0));
    context.lineTo(width, yPosition(0));
  }
  context.stroke();

  const previousAngleMode = useDegrees;
  useDegrees = false;
  let drawing = false;
  let previousY;
  let drawnSamples = 0;
  try {
    context.strokeStyle = styles.getPropertyValue("--operator-background");
    context.lineWidth = 2;
    context.beginPath();
    for (let index = 0; index <= 600; index += 1) {
      const x = xMin + ((xMax - xMin) * index) / 600;
      let y;
      try {
        y = Number(calculate(expressionInput.value, x));
      } catch {
        drawing = false;
        continue;
      }
      if (!Number.isFinite(y) || Math.abs(y) > (Math.abs(yMin) + Math.abs(yMax)) * 1000) {
        drawing = false;
        continue;
      }
      const px = xPosition(x);
      const py = yPosition(y);
      if (drawing && Math.abs(py - previousY) < height * 2) context.lineTo(px, py);
      else context.moveTo(px, py);
      previousY = py;
      drawing = true;
      drawnSamples += 1;
    }
    context.stroke();
  } finally {
    useDegrees = previousAngleMode;
  }
  if (!drawnSamples) {
    result.textContent = "The function could not be evaluated in this x range.";
    return;
  }
  result.textContent = `Plotted y = ${expressionInput.value} in the selected range (radians).`;
}

function updateCalculatorType() {
  const category = calculatorCategory.value;
  const mathematical = category === "mathematical";
  const fitness = category === "fitness";
  const miscellaneous = category === "miscellaneous";
  const financial = category === "financial";
  const showMathCalculator = mathematical && mathTool.value === "calculator";
  const showAlgebra = mathematical && mathTool.value === "algebra";
  const showCalculus = mathematical && mathTool.value === "calculus";
  const showTrigonometry = mathematical && mathTool.value === "trigonometry";
  const showShapes = mathematical && mathTool.value === "shapes";
  const showGraphing = mathematical && mathTool.value === "graphing";
  const showAge = miscellaneous && miscTool.value === "age";
  const showBmi = fitness && fitnessTool.value === "bmi";
  const showBodyFat = fitness && fitnessTool.value === "body-fat";

  mathCalculator.hidden = !showMathCalculator;
  algebraCalculator.hidden = !showAlgebra;
  calculusCalculator.hidden = !showCalculus;
  trigonometryCalculator.hidden = !showTrigonometry;
  shapeCalculator.hidden = !showShapes;
  graphingCalculator.hidden = !showGraphing;
  ageCalculator.hidden = !showAge;
  bmiCalculator.hidden = !showBmi;
  bodyFatCalculator.hidden = !showBodyFat;
  mathModeControls.hidden = !showMathCalculator;
  mathToolMenu.hidden = !mathematical;
  fitnessToolMenu.hidden = !fitness;
  miscToolMenu.hidden = !miscellaneous;
  financialToolMenu.hidden = !financial;

  const implemented = showMathCalculator || showAlgebra || showCalculus || showTrigonometry
    || showShapes || showGraphing || showAge || showBmi || showBodyFat;
  toolPlaceholder.hidden = implemented;
  if (!implemented) {
    const activeMenu = mathematical ? mathTool : fitness ? fitnessTool : financial ? financialTool : miscTool;
    const selectedOption = activeMenu.selectedOptions[0];
    document.querySelector("#placeholder-heading").textContent = selectedOption.textContent;
    document.querySelector("#placeholder-message").textContent =
      `${selectedOption.textContent} is listed, but its calculator is not implemented yet.`;
  }

  const scientific = showMathCalculator && calculatorMode.value === "scientific";
  scientificKeys.hidden = !scientific;
  angleMode.hidden = !scientific;
}

function equals() {
  if (!expression) return;

  try {
    const completedExpression = closeOpenParentheses(expression);
    const answer = calculate(completedExpression);
    expressionElement.textContent = `${formatExpression(completedExpression)} =`;
    setDisplayResult(answer);
    expression = answer;
    justCalculated = true;
  } catch {
    setDisplayResult("Error");
  }
}

keys.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.value) insertValue(button.dataset.value);
  if (button.dataset.action === "clear") clear();
  if (button.dataset.action === "backspace") backspace();
  if (button.dataset.action === "equals") equals();
  if (button.dataset.action?.startsWith("memory-")) useMemory(button.dataset.action);
});

scientificKeys.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button?.dataset.insert) insertValue(button.dataset.insert);
  if (button?.dataset.function) applyFunction(button.dataset.function);
  if (button?.dataset.action === "square" || button?.dataset.action === "reciprocal") {
    applyUnaryAction(button.dataset.action);
  }
  if (button.dataset.action === "log-base") applyTwoArgumentFunction("logbase");
  if (button.dataset.action === "y-root") applyTwoArgumentFunction("root");
  if (button.dataset.action?.startsWith("memory-")) useMemory(button.dataset.action);
});

calculatorCategory.addEventListener("change", updateCalculatorType);
mathTool.addEventListener("change", updateCalculatorType);
calculatorMode.addEventListener("change", updateCalculatorType);
fitnessTool.addEventListener("change", updateCalculatorType);
miscTool.addEventListener("change", updateCalculatorType);
financialTool.addEventListener("change", updateCalculatorType);
document.querySelector("#calculate-age").addEventListener("click", calculateAge);
document.querySelector("#calculate-bmi").addEventListener("click", calculateBmi);
document.querySelector("#calculate-body-fat").addEventListener("click", calculateBodyFat);
document.querySelector("#solve-equation").addEventListener("click", solveAlgebraEquation);
document.querySelector("#calculate-derivative").addEventListener("click", calculateDerivative);
document.querySelector("#calculate-integral").addEventListener("click", calculateIntegral);
document.querySelector("#calculate-trig").addEventListener("click", calculateTrigonometry);
document.querySelector("#shape-type").addEventListener("change", updateShapeFields);
document.querySelector("#calculate-shape").addEventListener("click", calculateShape);
document.querySelector("#plot-graph").addEventListener("click", plotGraph);
document.querySelector("#bodyfat-sex").addEventListener("change", updateBodyFatFields);
updateShapeFields();
updateBodyFatFields();

const birthDateInput = document.querySelector("#birth-date");
const today = new Date();
birthDateInput.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

angleMode.addEventListener("click", () => {
  useDegrees = !useDegrees;
  angleMode.textContent = useDegrees ? "DEG" : "RAD";
  updateDisplay();
});

document.querySelector("#theme-open").addEventListener("click", () => themeDialog.showModal());
document.querySelector("#settings-open").addEventListener("click", () => settingsDialog.showModal());
document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => document.querySelector(`#${button.dataset.closeDialog}`).close());
});

document.querySelectorAll("[data-apply-theme]").forEach((button) => {
  button.addEventListener("click", () => {
    preferences.theme = button.dataset.applyTheme;
    savePreferences(themeStatus);
    themeDialog.close();
  });
});

document.querySelectorAll("[data-setting]").forEach((select) => {
  select.addEventListener("change", () => {
    preferences[select.dataset.setting] = select.value;
    savePreferences(settingsStatus);
  });
});

modeToggle.addEventListener("click", () => {
  preferences.mode = preferences.mode === "dark" ? "light" : "dark";
  savePreferences(settingsStatus);
});

applyPreferences();
updateCalculatorType();

document.addEventListener("keydown", (event) => {
  if (calculatorCategory.value !== "mathematical" || mathTool.value !== "calculator"
    || event.target.matches("input, textarea, select, [contenteditable='true']")) return;

  if (/^[0-9.+\-*/%^!(),]$/.test(event.key)) {
    insertValue(event.key);
  } else if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    equals();
  } else if (event.key === "Backspace") {
    backspace();
  } else if (event.key === "Escape") {
    clear();
  }
});
