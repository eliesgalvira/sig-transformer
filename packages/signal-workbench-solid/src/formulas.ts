import type { CommittedSignal, Waveform } from "./signal.js";
import type { OutputType } from "./transform.js";

type Formulas = Record<Waveform, string>;

const tex = String.raw;

export function getInputFormula({
  waveform,
  amplitude,
}: CommittedSignal): string {
  const formulas: Formulas = {
    square: tex`\textbf{x}[n] = A \cdot \Pi \left(\frac{nT-X}{P}\right)`,
    triangle: tex`\textbf{x}[n] = A \cdot \Lambda \left(\frac{nT-X}{2P}\right)`,
    sinc: tex`\textbf{x}[n] = A \cdot \text{sinc}(f_0nT - \varphi ) = A \cdot \frac{\sin(f_0 \pi nT - \varphi )}{f_0 \pi nT - \varphi }`,
    sin: tex`\textbf{x}[n] = A \cdot \sin(2\pi f_0nT + \varphi )`,
    cos: tex`\textbf{x}[n] = A \cdot \cos(2\pi f_0nT + \varphi )`,
    exp: tex`\textbf{x}[n] = ${amplitude}\cdot e^{nT}`,
    sign: tex`\textbf{x}[n] = \frac{nT}{|nT|} \forall n \neq 0`,
  };

  return formulas[waveform];
}

export function getOutputFormula(
  { waveform, phase, end }: CommittedSignal,
  outputType: OutputType,
): string {
  const centered = phase === 0;
  const formulas: Record<OutputType, Formulas> = {
    modulus: {
      square: tex`|\mathcal{F}| = |A| \cdot P|\text{sinc}(Pf)|`,
      triangle: tex`|\mathcal{F}| = |A| \cdot P\text{sinc}^2(Pf)`,
      sinc: tex`|\mathcal{F}| = |A| \cdot \Pi \left(\frac{f}{f_0}\right)`,
      cos: tex`|\mathcal{F}| = \frac{|A|}{2}[\delta (f + f_0) + \delta (f - f_0)]`,
      sin: tex`|\mathcal{F}| = \frac{|A|}{2}[\delta (f + f_0) + \delta (f - f_0)]`,
      exp: tex`|\mathcal{F}| = e^{${end}}\cdot \frac{1}{2\pi |f|+1}`,
      sign: tex`|\mathcal{F}| = \left| \frac{2}{f} \right|`,
    },
    real: {
      square: centered
        ? tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}(Pf)`
        : tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}(Pf)\cos(2\pi f X)`,
      triangle: centered
        ? tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}^2(Pf)`
        : tex`\Re(\mathcal{F}) = A \cdot P\text{sinc}^2(Pf)\cos(2\pi f X)`,
      sinc: centered
        ? tex`\Re(\mathcal{F}) = A \cdot \Pi\left(\frac{f}{f_0}\right)`
        : tex`\Re(\mathcal{F}) = A \cdot \Pi\left(\frac{f}{f_0}\right)\cos(2\pi f \varphi)`,
      cos: centered
        ? tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]`
        : tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]\cos(\varphi)`,
      sin: centered
        ? tex`\Re(\mathcal{F}) = 0`
        : tex`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\cos(\varphi)`,
      exp: tex`\Re(\mathcal{F})`,
      sign: tex`\Re(\mathcal{F}) = 0`,
    },
    imaginary: {
      square: centered
        ? tex`\Im(\mathcal{F}) = 0`
        : tex`\Im(\mathcal{F}) = -A \cdot P\text{sinc}(Pf)\sin(2\pi f X)`,
      triangle: centered
        ? tex`\Im(\mathcal{F}) = 0`
        : tex`\Im(\mathcal{F}) = -A \cdot P\text{sinc}^2(Pf)\sin(2\pi f X)`,
      sinc: centered
        ? tex`\Im(\mathcal{F}) = 0`
        : tex`\Im(\mathcal{F}) = -A \cdot \Pi\left(\frac{f}{f_0}\right)\sin(2\pi f \varphi)`,
      cos: centered
        ? tex`\Im(\mathcal{F}) = 0`
        : tex`\Re(\mathcal{F}) = \frac{A}{2}[\delta (f + f_0) + \delta (f - f_0)]\sin(\varphi)`,
      sin: centered
        ? tex`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]`
        : tex`\Im(\mathcal{F}) = - \frac{A}{2}[\delta (f - f_0) - \delta (f + f_0)]\sin(\varphi)`,
      exp: tex`\Im(\mathcal{F})`,
      sign: tex`\Im(\mathcal{F}) = -\frac{2}{f}`,
    },
  };

  return formulas[outputType][waveform];
}
