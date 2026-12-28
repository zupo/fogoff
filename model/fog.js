// The transition represents a fluctuating fog top. Street air is saturated at 0 °C.
export function intake(height, depth, inversion, humidity) {
  const exposed = 1 / (1 + Math.exp((depth - height) / 35))
  const temperature = inversion * exposed
  const rh = 100 - exposed * (100 - humidity)
  const saturation = (t) => 6.112 * Math.exp((17.67 * t) / (243.5 + t))
  const pressureRatio = Math.exp(height / 8000)
  const outlet = (temperature + 273.15) * pressureRatio ** 0.286 - 273.15
  const delivered = (rh * pressureRatio * saturation(temperature)) / saturation(outlet)

  // A deeper layer needs more mixing. The spread is a visual scenario, not a measured fan range.
  const deficitGramsPerM3 = (216.7 * saturation(outlet) * (1 - delivered / 100)) / (outlet + 273.15)
  const drying = exposed * (deficitGramsPerM3 / 2) * (180 / depth)
  const strength = drying / (0.32 + drying)
  return {
    rh,
    delivered,
    outlet,
    opacity: 1 - Math.exp(-2.6 * drying),
    radius: 310 * Math.sqrt(strength),
  }
}
