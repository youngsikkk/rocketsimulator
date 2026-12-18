// NAR Standards & Testing, Estes RASP samples. Time in seconds, thrust in newtons.
// RASP defines an implicit (0, 0) point. Keep the original time spacing.
export const motors = {
  A8: {
    name: 'Estes A8-3', delay: 3, mass: 16.7, propellantMass: 3.3,
    source: 'https://www.thrustcurve.org/motors/cert/62e1472fd917b20004b6c82c/A8.pdf#page=2',
    samples: [
      [0, 0], [0.041, 0.512], [0.084, 2.115], [0.127, 4.358],
      [0.166, 6.794], [0.192, 8.588], [0.206, 9.294], [0.226, 9.73],
      [0.236, 8.845], [0.247, 7.179], [0.261, 5.063], [0.277, 3.717],
      [0.306, 3.205], [0.351, 2.884], [0.405, 2.499], [0.467, 2.307],
      [0.532, 2.371], [0.589, 2.371], [0.632, 2.371], [0.652, 2.243],
      [0.668, 1.794], [0.684, 1.153], [0.703, 0.448], [0.73, 0],
    ],
  },
  B6: {
    name: 'Estes B6-4', delay: 4, mass: 19.1, propellantMass: 5.6,
    source: 'https://www.thrustcurve.org/motors/cert/60c63bfdb5bc370004713ea9/B6.pdf#page=2',
    samples: [
      [0, 0], [0.023, 0.688], [0.057, 2.457], [0.089, 4.816],
      [0.116, 7.274], [0.148, 9.929], [0.171, 12.14], [0.191, 11.695],
      [0.2, 10.719], [0.209, 9.24], [0.23, 7.667], [0.255, 6.488],
      [0.305, 5.505], [0.375, 4.816], [0.477, 4.62], [0.58, 4.62],
      [0.671, 4.521], [0.746, 4.226], [0.786, 4.325], [0.802, 3.145],
      [0.825, 1.572], [0.86, 0],
    ],
  },
  C6: {
    name: 'Estes C6-5', delay: 5, mass: 24, propellantMass: 10.8,
    source: 'https://www.thrustcurve.org/motors/cert/62e14a0ad917b20004b6c840/C6.pdf#page=2',
    samples: [
      [0, 0], [0.031, 0.946], [0.092, 4.826], [0.139, 9.936],
      [0.192, 14.09], [0.209, 11.446], [0.231, 7.381], [0.248, 6.151],
      [0.292, 5.489], [0.37, 4.921], [0.475, 4.448], [0.671, 4.258],
      [0.702, 4.542], [0.723, 4.164], [0.85, 4.448], [1.063, 4.353],
      [1.211, 4.353], [1.242, 4.069], [1.303, 4.258], [1.468, 4.353],
      [1.656, 4.448], [1.821, 4.448], [1.834, 2.933], [1.847, 1.325],
      [1.86, 0],
    ],
  },
  D12: {
    name: 'Estes D12-5', delay: 5, mass: 45.2, propellantMass: 21.1,
    source: 'https://www.thrustcurve.org/motors/cert/62e14acfd917b20004b6c844/D12.pdf#page=2',
    samples: [
      [0, 0], [0.049, 2.569], [0.116, 9.369], [0.184, 17.275],
      [0.237, 24.258], [0.282, 29.73], [0.297, 27.01], [0.311, 22.589],
      [0.322, 17.99], [0.348, 14.126], [0.386, 12.099], [0.442, 10.808],
      [0.546, 9.876], [0.718, 9.306], [0.879, 9.105], [1.066, 8.901],
      [1.257, 8.698], [1.436, 8.31], [1.59, 8.294], [1.612, 4.613],
      [1.65, 0],
    ],
  },
} as const

export type MotorId = keyof typeof motors
type Sample = readonly [number, number]

function buildCurve(samples: readonly Sample[]) {
  let impulse = 0
  const points = samples.map(([time, thrust], index) => {
    if (index) {
      const [previousTime, previousThrust] = samples[index - 1]
      impulse += (time - previousTime) * (thrust + previousThrust) / 2
    }
    return { time, thrust, impulse }
  })
  const burnTime = points[points.length - 1].time
  return { points, burnTime, impulse, thrust: impulse / burnTime }
}

export const ENGINE_PRESETS = (Object.keys(motors) as MotorId[]).map(id => ({
  id, ...motors[id], ...buildCurve(motors[id].samples),
}))

export type EnginePreset = typeof ENGINE_PRESETS[number]

// Integrate the same piecewise-linear curve used for instantaneous thrust.
export function sampleMotor(motor: EnginePreset, t: number) {
  if (t >= motor.burnTime) return { thrust: 0, impulse: motor.impulse }
  const i = motor.points.findIndex(point => point.time > t)
  if (i <= 0) return { thrust: 0, impulse: 0 }
  const a = motor.points[i - 1]
  const b = motor.points[i]
  const dt = t - a.time
  const thrust = a.thrust + (b.thrust - a.thrust) * dt / (b.time - a.time)
  return { thrust, impulse: a.impulse + dt * (a.thrust + thrust) / 2 }
}
