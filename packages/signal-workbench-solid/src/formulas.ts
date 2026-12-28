import { getWaveformParameters, type CommittedSignal } from "./signal.js";
import type { OutputType } from "./transform.js";

const tex = String.raw;

export const FORMULA_TEMPLATES = {
  inputSquare: tex`\textbf{x}[n] = A \cdot \Pi \left(\frac{nT-X}{P}\right)`,
  inputTriangle: tex`\textbf{x}[n] = A \cdot \Lambda \left(\frac{nT-X}{2P}\right)`,
  inputSinc: tex`\textbf{x}[n] = A \cdot \text{sinc}\!\left(f_0 nT - \frac{\varphi}{\pi}\right) = A \cdot \frac{\sin(\pi f_0 nT - \varphi)}{\pi f_0 nT - \varphi}`,
  inputSin: tex`\textbf{x}[n] = A \cdot \sin(2\pi f_0nT + \varphi )`,
  inputCos: tex`\textbf{x}[n] = A \cdot \cos(2\pi f_0nT + \varphi )`,
  inputExp: tex`\textbf{x}[n] = A \cdot e^{nT},\; nT \in [a, b]`,
  inputSignSymmetric: tex`\textbf{x}[n] = \frac{nT}{|nT|},\; nT \in [-b, b] \setminus \{0\}`,
  inputSignAsymmetric: tex`\textbf{x}[n] = \frac{nT}{|nT|},\; nT \in [a, b] \setminus \{0\}`,

  modulusSquare: tex`|\mathcal{F}| = |A| \cdot P|\text{sinc}(Pf)|`,
  modulusTriangle: tex`|\mathcal{F}| = |A| \cdot P\text{sinc}^2(Pf)`,
  modulusSinc: tex`|\mathcal{F}| = \frac{|A|}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)`,
  modulusTrig: tex`|\mathcal{F}| = \frac{|A|}{2}[\delta (f + f_0) + \delta (f - f_0)]`,
  modulusExp: tex`|\mathcal{F}| = |A| \cdot \frac{\left|e^{(1 - i 2\pi f)b} - e^{(1 - i 2\pi f)a}\right|}{\sqrt{1 + (2\pi f)^2}}`,
  modulusSignSymmetric: tex`|\mathcal{F}| = \frac{1 - \cos(2\pi f b)}{\pi |f|}`,
  modulusSignAsymmetric: tex`|\mathcal{F}| = \frac{\left|2 - e^{-i 2\pi f a} - e^{-i 2\pi f b}\right|}{2\pi |f|}`,

  realSquareCentered: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}(Pf)`,
  realSquareShifted: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}(Pf)\cos(2\pi f X)`,
  realTriangleCentered: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}^2(Pf)`,
  realTriangleShifted: tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}^2(Pf)\cos(2\pi f X)`,
  realSincCentered: tex`\Re(\mathcal{F}) = \frac{A}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)`,
  realSincShifted: tex`\Re(\mathcal{F}) = \frac{A}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)\cos\left(\frac{2 f \varphi}{f_0}\right)`,
  realCosCentered: tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]`,
  realCosShifted: tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]\cos(\varphi)`,
  realSinShifted: tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]\sin(\varphi)`,
  realZero: tex`\Re(\mathcal{F}) = 0`,
  realExp: tex`\Re(\mathcal{F}) = \left.\frac{A\,e^t\bigl(\cos(2\pi f t) + 2\pi f\sin(2\pi f t)\bigr)}{1 + (2\pi f)^2}\right|_{a}^{b}`,
  realSignAsymmetric: tex`\Re(\mathcal{F}) = \frac{\sin(2\pi f b) + \sin(2\pi f a)}{2\pi f}`,

  imaginaryZero: tex`\Im(\mathcal{F}) = 0`,
  imaginarySquareShifted: tex`\Im(\mathcal{F}) = -A \cdot P\text{sinc}(Pf)\sin(2\pi f X)`,
  imaginaryTriangleShifted: tex`\Im(\mathcal{F}) = -A \cdot P\text{sinc}^2(Pf)\sin(2\pi f X)`,
  imaginarySincShifted: tex`\Im(\mathcal{F}) = -\frac{A}{f_0} \cdot \Pi\left(\frac{f}{f_0}\right)\sin\left(\frac{2 f \varphi}{f_0}\right)`,
  imaginaryCosShifted: tex`\Im(\mathcal{F}) = \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\sin(\varphi)`,
  imaginarySinCentered: tex`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]`,
  imaginarySinShifted: tex`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\cos(\varphi)`,
  imaginaryExp: tex`\Im(\mathcal{F}) = \left.\frac{A\,e^t\bigl(2\pi f\cos(2\pi f t) - \sin(2\pi f t)\bigr)}{1 + (2\pi f)^2}\right|_{a}^{b}`,
  imaginarySignSymmetric: tex`\Im(\mathcal{F}) = -\frac{1 - \cos(2\pi f b)}{\pi f}`,
  imaginarySignAsymmetric: tex`\Im(\mathcal{F}) = -\frac{2 - \cos(2\pi f b) - \cos(2\pi f a)}{2\pi f}`,
} as const;

export type FormulaTemplateKey = keyof typeof FORMULA_TEMPLATES;

export function selectInputFormula(signal: CommittedSignal): FormulaTemplateKey {
  const params = getWaveformParameters(signal);
  switch (params.waveform) {
    case "square":
      return "inputSquare";
    case "triangle":
      return "inputTriangle";
    case "sinc":
      return "inputSinc";
    case "sin":
      return "inputSin";
    case "cos":
      return "inputCos";
    case "exp":
      return "inputExp";
    case "sign":
      return params.symmetric ? "inputSignSymmetric" : "inputSignAsymmetric";
  }
}

export function selectOutputFormula(
  signal: CommittedSignal,
  outputType: OutputType,
): FormulaTemplateKey {
  const params = getWaveformParameters(signal);

  switch (params.waveform) {
    case "square": {
      const centered = params.shift === 0;
      if (outputType === "modulus") return "modulusSquare";
      if (outputType === "real") {
        return centered ? "realSquareCentered" : "realSquareShifted";
      }
      return centered ? "imaginaryZero" : "imaginarySquareShifted";
    }
    case "triangle": {
      const centered = params.shift === 0;
      if (outputType === "modulus") return "modulusTriangle";
      if (outputType === "real") {
        return centered ? "realTriangleCentered" : "realTriangleShifted";
      }
      return centered ? "imaginaryZero" : "imaginaryTriangleShifted";
    }
    case "sinc": {
      const centered = params.phaseRad === 0;
      if (outputType === "modulus") return "modulusSinc";
      if (outputType === "real") {
        return centered ? "realSincCentered" : "realSincShifted";
      }
      return centered ? "imaginaryZero" : "imaginarySincShifted";
    }
    case "cos": {
      const centered = params.phaseRad === 0;
      if (outputType === "modulus") return "modulusTrig";
      if (outputType === "real") {
        return centered ? "realCosCentered" : "realCosShifted";
      }
      return centered ? "imaginaryZero" : "imaginaryCosShifted";
    }
    case "sin": {
      const centered = params.phaseRad === 0;
      if (outputType === "modulus") return "modulusTrig";
      if (outputType === "real") {
        return centered ? "realZero" : "realSinShifted";
      }
      return centered ? "imaginarySinCentered" : "imaginarySinShifted";
    }
    case "exp":
      if (outputType === "modulus") return "modulusExp";
      if (outputType === "real") return "realExp";
      return "imaginaryExp";
    case "sign":
      if (outputType === "modulus") {
        return params.symmetric
          ? "modulusSignSymmetric"
          : "modulusSignAsymmetric";
      }
      if (outputType === "real") {
        return params.symmetric ? "realZero" : "realSignAsymmetric";
      }
      return params.symmetric
        ? "imaginarySignSymmetric"
        : "imaginarySignAsymmetric";
  }
}

export function getInputFormula(signal: CommittedSignal): string {
  return FORMULA_TEMPLATES[selectInputFormula(signal)];
}

export function getOutputFormula(
  signal: CommittedSignal,
  outputType: OutputType,
): string {
  return FORMULA_TEMPLATES[selectOutputFormula(signal, outputType)];
}
