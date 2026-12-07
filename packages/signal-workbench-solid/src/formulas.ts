import type { CommittedSignal, Waveform } from "./signal.js";
import type { OutputType } from "./transform.js";

const tex = String.raw;

export const VALUE_SENTINEL = "99999";
export const EXPONENT_SENTINEL = "88888";

export const FORMULA_TEMPLATES = {
  inputSquare: tex`\textbf{x}[n] = A \cdot \Pi \left(\frac{nT-X}{P}\right)`,
  inputTriangle: tex`\textbf{x}[n] = A \cdot \Lambda \left(\frac{nT-X}{2P}\right)`,
  inputSinc: tex`\textbf{x}[n] = A \cdot \text{sinc}(f_0nT - \varphi ) = A \cdot \frac{\sin(f_0 \pi nT - \varphi )}{f_0 \pi nT - \varphi }`,
  inputSin: tex`\textbf{x}[n] = A \cdot \sin(2\pi f_0nT + \varphi )`,
  inputCos: tex`\textbf{x}[n] = A \cdot \cos(2\pi f_0nT + \varphi )`,
  inputExpPos: tex`\textbf{x}[n] = ${VALUE_SENTINEL}\cdot e^{nT}`,
  inputExpNeg: tex`\textbf{x}[n] = -${VALUE_SENTINEL}\cdot e^{nT}`,
  inputExpPosSciNeg: tex`\textbf{x}[n] = ${VALUE_SENTINEL}e-${EXPONENT_SENTINEL}\cdot e^{nT}`,
  inputExpNegSciNeg: tex`\textbf{x}[n] = -${VALUE_SENTINEL}e-${EXPONENT_SENTINEL}\cdot e^{nT}`,
  inputSign: tex`\textbf{x}[n] = \frac{nT}{|nT|} \forall n \neq 0`,

  modulusSquare: tex`|\mathcal{F}| = |A| \cdot P|\text{sinc}(Pf)|`,
  modulusTriangle: tex`|\mathcal{F}| = |A| \cdot P\text{sinc}^2(Pf)`,
  modulusSinc: tex`|\mathcal{F}| = |A| \cdot \Pi \left(\frac{f}{f_0}\right)`,
  modulusTrig: tex`|\mathcal{F}| = \frac{|A|}{2}[\delta (f + f_0) + \delta (f - f_0)]`,
  modulusExpPos: tex`|\mathcal{F}| = e^{${VALUE_SENTINEL}}\cdot \frac{1}{2\pi |f|+1}`,
  modulusExpNeg: tex`|\mathcal{F}| = e^{-${VALUE_SENTINEL}}\cdot \frac{1}{2\pi |f|+1}`,
  modulusExpPosSciNeg: tex`|\mathcal{F}| = e^{${VALUE_SENTINEL}e-${EXPONENT_SENTINEL}}\cdot \frac{1}{2\pi |f|+1}`,
  modulusExpNegSciNeg: tex`|\mathcal{F}| = e^{-${VALUE_SENTINEL}e-${EXPONENT_SENTINEL}}\cdot \frac{1}{2\pi |f|+1}`,
  modulusSign: tex`|\mathcal{F}| = \left| \frac{2}{f} \right|`,

  realSquareCentered: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}(Pf)`,
  realSquareShifted: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}(Pf)\cos(2\pi f X)`,
  realTriangleCentered: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}^2(Pf)`,
  realTriangleShifted: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}^2(Pf)\cos(2\pi f X)`,
  realSincCentered: tex`\Re(\mathcal{F}) = A \cdot \Pi\left(\frac{f}{f_0}\right)`,
  realSincShifted: tex`\Re(\mathcal{F}) = A \cdot \Pi\left(\frac{f}{f_0}\right)\cos(2\pi f \varphi)`,
  realCosCentered: tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]`,
  realCosShifted: tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]\cos(\varphi)`,
  realSinShifted: tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]\sin(\varphi)`,
  realZero: tex`\Re(\mathcal{F}) = 0`,
  realExp: tex`\Re(\mathcal{F})`,

  imaginaryZero: tex`\Im(\mathcal{F}) = 0`,
  imaginarySquareShifted: tex`\Im(\mathcal{F}) = -A \cdot P\text{sinc}(Pf)\sin(2\pi f X)`,
  imaginaryTriangleShifted: tex`\Im(\mathcal{F}) = -A \cdot P\text{sinc}^2(Pf)\sin(2\pi f X)`,
  imaginarySincShifted: tex`\Im(\mathcal{F}) = -A \cdot \Pi\left(\frac{f}{f_0}\right)\sin(2\pi f \varphi)`,
  imaginaryCosShifted: tex`\Im(\mathcal{F}) = \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\sin(\varphi)`,
  imaginarySinCentered: tex`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]`,
  imaginarySinShifted: tex`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\cos(\varphi)`,
  imaginaryExp: tex`\Im(\mathcal{F})`,
  imaginarySign: tex`\Im(\mathcal{F}) = -\frac{2}{f}`,
} as const;

export type FormulaTemplateKey = keyof typeof FORMULA_TEMPLATES;

export interface FormulaSelection {
  readonly key: FormulaTemplateKey;
  readonly value?: string;
  readonly exponent?: string;
}

interface NumberTemplates {
  readonly pos: FormulaTemplateKey;
  readonly neg: FormulaTemplateKey;
  readonly posSciNeg: FormulaTemplateKey;
  readonly negSciNeg: FormulaTemplateKey;
}

const INPUT_EXP_TEMPLATES: NumberTemplates = {
  pos: "inputExpPos",
  neg: "inputExpNeg",
  posSciNeg: "inputExpPosSciNeg",
  negSciNeg: "inputExpNegSciNeg",
};

const MODULUS_EXP_TEMPLATES: NumberTemplates = {
  pos: "modulusExpPos",
  neg: "modulusExpNeg",
  posSciNeg: "modulusExpPosSciNeg",
  negSciNeg: "modulusExpNegSciNeg",
};

const NUMBER_PATTERN = /^(-?)(\d+(?:\.\d+)?)(?:e-(\d+))?$/;

function selectNumberTemplate(
  number: number,
  templates: NumberTemplates,
): FormulaSelection {
  const normalized = Object.is(number, -0) ? 0 : number;
  const match = NUMBER_PATTERN.exec(String(normalized));
  if (match === null) {
    throw new RangeError(`Unsupported formula number: ${String(number)}`);
  }
  const [, sign, digits, exponent] = match;
  const negative = sign === "-";
  if (exponent !== undefined) {
    return {
      key: negative ? templates.negSciNeg : templates.posSciNeg,
      value: digits,
      exponent,
    };
  }
  return {
    key: negative ? templates.neg : templates.pos,
    value: digits,
  };
}

export function applyFormulaTemplate(
  templates: Readonly<Record<FormulaTemplateKey, string>>,
  selection: FormulaSelection,
): string {
  let result = templates[selection.key];
  if (selection.value !== undefined) {
    result = result.replaceAll(VALUE_SENTINEL, selection.value);
  }
  if (selection.exponent !== undefined) {
    result = result.replaceAll(EXPONENT_SENTINEL, selection.exponent);
  }
  return result;
}

const STATIC_INPUT_KEYS: Record<Exclude<Waveform, "exp">, FormulaTemplateKey> =
  {
    square: "inputSquare",
    triangle: "inputTriangle",
    sinc: "inputSinc",
    sin: "inputSin",
    cos: "inputCos",
    sign: "inputSign",
  };

export function selectInputFormula({
  waveform,
  amplitude,
}: CommittedSignal): FormulaSelection {
  if (waveform === "exp") {
    return selectNumberTemplate(amplitude, INPUT_EXP_TEMPLATES);
  }
  return { key: STATIC_INPUT_KEYS[waveform] };
}

export function selectOutputFormula(
  { waveform, phase, end }: CommittedSignal,
  outputType: OutputType,
): FormulaSelection {
  const centered = phase === 0;
  if (outputType === "modulus") {
    if (waveform === "exp") {
      return selectNumberTemplate(end, MODULUS_EXP_TEMPLATES);
    }
    const keys: Record<Exclude<Waveform, "exp">, FormulaTemplateKey> = {
      square: "modulusSquare",
      triangle: "modulusTriangle",
      sinc: "modulusSinc",
      cos: "modulusTrig",
      sin: "modulusTrig",
      sign: "modulusSign",
    };
    return { key: keys[waveform] };
  }

  if (outputType === "real") {
    const keys: Record<Waveform, FormulaTemplateKey> = {
      square: centered ? "realSquareCentered" : "realSquareShifted",
      triangle: centered ? "realTriangleCentered" : "realTriangleShifted",
      sinc: centered ? "realSincCentered" : "realSincShifted",
      cos: centered ? "realCosCentered" : "realCosShifted",
      sin: centered ? "realZero" : "realSinShifted",
      exp: "realExp",
      sign: "realZero",
    };
    return { key: keys[waveform] };
  }

  const keys: Record<Waveform, FormulaTemplateKey> = {
    square: centered ? "imaginaryZero" : "imaginarySquareShifted",
    triangle: centered ? "imaginaryZero" : "imaginaryTriangleShifted",
    sinc: centered ? "imaginaryZero" : "imaginarySincShifted",
    cos: centered ? "imaginaryZero" : "imaginaryCosShifted",
    sin: centered ? "imaginarySinCentered" : "imaginarySinShifted",
    exp: "imaginaryExp",
    sign: "imaginarySign",
  };
  return { key: keys[waveform] };
}

export function getInputFormula(signal: CommittedSignal): string {
  return applyFormulaTemplate(FORMULA_TEMPLATES, selectInputFormula(signal));
}

export function getOutputFormula(
  signal: CommittedSignal,
  outputType: OutputType,
): string {
  return applyFormulaTemplate(
    FORMULA_TEMPLATES,
    selectOutputFormula(signal, outputType),
  );
}
