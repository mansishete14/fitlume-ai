import { useEffect, useState } from 'react'
import { useSpring, useMotionValueEvent } from 'framer-motion'

export default function AnimatedNumber({
  value,
  decimals = 0,
  suffix = '',
  prefix = '',
  className = '',
  formatComma = false,
}) {
  const spring = useSpring(value, { stiffness: 120, damping: 20, mass: 0.6 })
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    spring.set(value)
  }, [value, spring])

  useMotionValueEvent(spring, 'change', (latest) => {
    setDisplay(latest)
  })

  const rounded = decimals > 0 ? display.toFixed(decimals) : Math.round(display)
  const formatted =
    formatComma && decimals === 0 ? Number(rounded).toLocaleString('en-US') : String(rounded)

  return (
    <span className={`font-mono-num ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
