// Unit conversion tables. Every non-temperature unit stores a factor to the
// category base unit, so conversion is a single multiply/divide.

export type UnitCategory =
  | "length"
  | "weight"
  | "temperature"
  | "area"
  | "volume"
  | "speed"
  | "time"
  | "digital";

export type Unit = { id: string; label: string; factor: number };

export const UNIT_CATEGORIES: { id: UnitCategory; units: Unit[] }[] = [
  {
    id: "length",
    units: [
      { id: "mm", label: "Millimetre (mm)", factor: 0.001 },
      { id: "cm", label: "Centimetre (cm)", factor: 0.01 },
      { id: "m", label: "Metre (m)", factor: 1 },
      { id: "km", label: "Kilometre (km)", factor: 1000 },
      { id: "in", label: "Inch (in)", factor: 0.0254 },
      { id: "ft", label: "Foot (ft)", factor: 0.3048 },
      { id: "yd", label: "Yard (yd)", factor: 0.9144 },
      { id: "mi", label: "Mile (mi)", factor: 1609.344 },
      { id: "nmi", label: "Nautical mile (nmi)", factor: 1852 },
    ],
  },
  {
    id: "weight",
    units: [
      { id: "mg", label: "Milligram (mg)", factor: 0.001 },
      { id: "g", label: "Gram (g)", factor: 1 },
      { id: "kg", label: "Kilogram (kg)", factor: 1000 },
      { id: "t", label: "Tonne (t)", factor: 1_000_000 },
      { id: "oz", label: "Ounce (oz)", factor: 28.349523125 },
      { id: "lb", label: "Pound (lb)", factor: 453.59237 },
      { id: "st", label: "Stone (st)", factor: 6350.29318 },
      { id: "ton", label: "US ton", factor: 907_184.74 },
    ],
  },
  {
    id: "temperature",
    units: [
      { id: "c", label: "Celsius (°C)", factor: 1 },
      { id: "f", label: "Fahrenheit (°F)", factor: 1 },
      { id: "k", label: "Kelvin (K)", factor: 1 },
      { id: "r", label: "Rankine (°R)", factor: 1 },
    ],
  },
  {
    id: "area",
    units: [
      { id: "mm2", label: "Square millimetre (mm²)", factor: 0.000001 },
      { id: "cm2", label: "Square centimetre (cm²)", factor: 0.0001 },
      { id: "m2", label: "Square metre (m²)", factor: 1 },
      { id: "ha", label: "Hectare (ha)", factor: 10_000 },
      { id: "km2", label: "Square kilometre (km²)", factor: 1_000_000 },
      { id: "ft2", label: "Square foot (ft²)", factor: 0.09290304 },
      { id: "yd2", label: "Square yard (yd²)", factor: 0.83612736 },
      { id: "acre", label: "Acre", factor: 4046.8564224 },
      { id: "mi2", label: "Square mile (mi²)", factor: 2_589_988.110336 },
    ],
  },
  {
    id: "volume",
    units: [
      { id: "ml", label: "Millilitre (mL)", factor: 0.001 },
      { id: "l", label: "Litre (L)", factor: 1 },
      { id: "m3", label: "Cubic metre (m³)", factor: 1000 },
      { id: "tsp", label: "Teaspoon (US)", factor: 0.00492892159375 },
      { id: "tbsp", label: "Tablespoon (US)", factor: 0.01478676478125 },
      { id: "floz", label: "Fluid ounce (US)", factor: 0.0295735295625 },
      { id: "cup", label: "Cup (US)", factor: 0.2365882365 },
      { id: "pt", label: "Pint (US)", factor: 0.473176473 },
      { id: "qt", label: "Quart (US)", factor: 0.946352946 },
      { id: "gal", label: "Gallon (US)", factor: 3.785411784 },
    ],
  },
  {
    id: "speed",
    units: [
      { id: "mps", label: "Metre/second (m/s)", factor: 1 },
      { id: "kmh", label: "Kilometre/hour (km/h)", factor: 1 / 3.6 },
      { id: "mph", label: "Mile/hour (mph)", factor: 0.44704 },
      { id: "fps", label: "Foot/second (ft/s)", factor: 0.3048 },
      { id: "knot", label: "Knot (kn)", factor: 0.514444444444 },
    ],
  },
  {
    id: "time",
    units: [
      { id: "ms", label: "Millisecond (ms)", factor: 0.001 },
      { id: "s", label: "Second (s)", factor: 1 },
      { id: "min", label: "Minute (min)", factor: 60 },
      { id: "h", label: "Hour (h)", factor: 3600 },
      { id: "day", label: "Day", factor: 86_400 },
      { id: "week", label: "Week", factor: 604_800 },
      { id: "month", label: "Month (average)", factor: 2_629_746 },
      { id: "year", label: "Year (average)", factor: 31_556_952 },
    ],
  },
  {
    id: "digital",
    units: [
      { id: "bit", label: "Bit (b)", factor: 0.125 },
      { id: "byte", label: "Byte (B)", factor: 1 },
      { id: "kb", label: "Kilobyte (kB)", factor: 1000 },
      { id: "mb", label: "Megabyte (MB)", factor: 1e6 },
      { id: "gb", label: "Gigabyte (GB)", factor: 1e9 },
      { id: "tb", label: "Terabyte (TB)", factor: 1e12 },
      { id: "kib", label: "Kibibyte (KiB)", factor: 1024 },
      { id: "mib", label: "Mebibyte (MiB)", factor: 1_048_576 },
      { id: "gib", label: "Gibibyte (GiB)", factor: 1_073_741_824 },
      { id: "tib", label: "Tebibyte (TiB)", factor: 1_099_511_627_776 },
    ],
  },
];

export function unitsOf(category: UnitCategory): Unit[] {
  return UNIT_CATEGORIES.find((c) => c.id === category)?.units ?? [];
}

function toCelsius(value: number, from: string): number {
  switch (from) {
    case "f":
      return (value - 32) / 1.8;
    case "k":
      return value - 273.15;
    case "r":
      return (value - 491.67) / 1.8;
    default:
      return value;
  }
}

function fromCelsius(value: number, to: string): number {
  switch (to) {
    case "f":
      return value * 1.8 + 32;
    case "k":
      return value + 273.15;
    case "r":
      return (value + 273.15) * 1.8;
    default:
      return value;
  }
}

export function convert(value: number, category: UnitCategory, from: string, to: string): number {
  if (!Number.isFinite(value)) return NaN;
  if (from === to) return value;
  if (category === "temperature") return fromCelsius(toCelsius(value, from), to);

  const units = unitsOf(category);
  const a = units.find((u) => u.id === from);
  const b = units.find((u) => u.id === to);
  if (!a || !b) return NaN;
  return (value * a.factor) / b.factor;
}
