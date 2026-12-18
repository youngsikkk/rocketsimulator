import test from 'node:test'
import assert from 'node:assert/strict'
import { sampleMotor } from '../src/motors.ts'
import { runSimulation, windAt } from '../src/simulation.ts'
import { DEFAULT_ROCKET_PARAMS, ENGINE_PRESETS, engineParams, FlightPhase } from '../src/types/rocket.ts'

function flight(changes = {}) {
  return runSimulation({ ...DEFAULT_ROCKET_PARAMS, launchAngle: 90, ...changes })
}

function close(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) < tolerance, actual + ' vs ' + expected)
}

test('vertical launch has zero drift and mirrored horizontal winds give mirrored tracks', () => {
  assert.equal(flight().results.landingX, 0)
  for (const parachute of [false, true]) {
    const right = flight({ parachute, windSpeed: 5, windDirection: 0 })
    const left = flight({ parachute, windSpeed: 5, windDirection: 180 })
    assert.ok(right.results.windAtApogee > 5)
    if (parachute) assert.ok(right.results.landingX > 0)
    close(right.results.burnoutPitch + left.results.burnoutPitch, Math.PI)
    close(right.results.landingX, -left.results.landingX)
    close(right.results.totalFlightTime, left.results.totalFlightTime)
    right.data.forEach((point, i) => close(point.x, -left.data[i].x))
  }
})

test('vacuum trajectory matches the closed form, including off-grid burnout and ground contact', () => {
  const burnTime = 0.357
  const { data, results } = flight({ burnTime, useCurve: false, dynamicPitch: false, dryMass: 80, engineMass: 20, propellantMass: 0,
    thrust: 4, dragCoefficient: 0, parachute: false })
  const acceleration = 40 - 9.81
  const speed = acceleration * burnTime
  const peak = acceleration * burnTime ** 2 / 2 + speed ** 2 / (2 * 9.81)
  close(results.maxAltitude, peak)
  close(results.burnoutVelocity, speed)
  close(results.apogeeTime, burnTime + speed / 9.81)
  close(results.totalFlightTime, results.apogeeTime + Math.sqrt(2 * peak / 9.81))
  assert.equal(data.at(-1).altitude, 0)
  assert.equal(data.at(-1).phase, FlightPhase.LANDED)
  assert.equal(data.at(-1).time, results.totalFlightTime)
})

test('all presets eject after burnout, including early deployment and flights over 120 s', () => {
  for (const motor of ENGINE_PRESETS) {
    const { data, results } = flight(engineParams(motor))
    close(results.deployment.time, motor.burnTime + motor.delay)
    assert.equal(results.deployment.phase, FlightPhase.RECOVERY)
    assert.ok(data.every((p, i) => !i || p.time > data[i - 1].time))
    assert.ok(data.every(p => p.altitude >= 0 && Number.isFinite(p.velocity)))
    close(results.landingDescentRate, 5, 0.01)
    if (motor.id === 'D12') assert.ok(flight({ ...engineParams(motor), descentRate: 3 }).results.totalFlightTime > 120)
  }
})

test('recovery increases flight time and wind drift, with distinct ground and descent speeds', () => {
  const open = flight({ dynamicPitch: false, windExponent: 0, windSpeed: 5, descentRate: 4 }).results
  const closed = flight({ dynamicPitch: false, windExponent: 0, windSpeed: 5, parachute: false }).results
  assert.ok(open.totalFlightTime > closed.totalFlightTime)
  assert.ok(open.range > closed.range)
  close(open.landingDescentRate, 4, 0.01)
  close(open.landingVelocity, Math.hypot(4, 5), 0.01)
  assert.equal(closed.deployment, null)
  const late = flight({ delay: 30, dynamicPitch: false, windExponent: 0, windSpeed: 5 })
  assert.equal(late.results.deployment, null)
  close(late.results.range, closed.range)
  assert.ok(!late.data.some(p => p.phase === FlightPhase.RECOVERY))
})

test('zero delay can deploy on ascent and invalid launch conditions surface errors', () => {
  const { results } = flight({ delay: 0, descentRate: 1 })
  close(results.deployment.time, results.params.burnTime)
  assert.ok(results.deployment.vy > 0 && results.deployment.time < results.apogeeTime)
  assert.throws(() => flight({ useCurve: false, thrust: 0 }), /이륙/)
  assert.throws(() => flight({ propellantMass: 50 }), /추진제/)
})


test('NAR samples preserve test impulse, peak, time knots and consumed propellant', () => {
  const specs = [[2.32, 9.73, 0.73], [4.33, 12.14, 0.86], [8.82, 14.09, 1.86], [16.84, 29.73, 1.65]]
  ENGINE_PRESETS.forEach((preset, index) => {
    const [impulse, peak, duration] = specs[index]
    const { data, results } = flight(engineParams(preset))
    close(results.impulse, impulse, 0.005)
    close(results.peakThrust, peak)
    close(preset.burnTime, duration)
    for (const point of preset.points) {
      const sample = data.find(entry => entry.time === point.time)
      assert.ok(sample)
      close(sample.thrust, point.thrust)
      close(sample.mass, 50 + preset.mass - preset.propellantMass * point.impulse / preset.impulse)
    }
    assert.ok(results.liftOffTime > 0)
    assert.ok(data.filter(point => point.time <= results.liftOffTime).every(point => point.altitude === 0))
    assert.ok(data.every((point, i) => !i || point.mass <= data[i - 1].mass + 1e-10))
  })
  const halfway = sampleMotor(ENGINE_PRESETS[0], 0.041 / 2)
  close(halfway.thrust, 0.256)
  close(halfway.impulse, 0.5 * 0.256 * 0.041 / 2)
})

test('constant thrust has equal impulse but a different acceleration history', () => {
  const baseline = flight({ useCurve: false })
  const measured = flight()
  close(baseline.results.impulse, measured.results.impulse)
  assert.ok(baseline.data[0].thrust > 0)
  assert.equal(measured.data[0].thrust, 0)
  assert.ok(Math.abs(measured.results.maxAltitude - baseline.results.maxAltitude) > 0.1)
})

test('pitch is held through guide exit and responds to relative wind after release', () => {
  const { data, results } = flight({ windSpeed: 5 })
  const guide = data.find(point => point.time === results.railExitTime)
  close(guide.altitude, DEFAULT_ROCKET_PARAMS.railLength)
  close(guide.pitch, Math.PI / 2)
  close(guide.pitchRate, 0)
  assert.ok(results.burnoutPitch > Math.PI / 2)
  const fixed = flight({ dynamicPitch: false, windSpeed: 5 })
  close(fixed.results.burnoutPitch, Math.PI / 2)
  assert.equal(fixed.results.railExitTime, null)
  assert.ok(Math.abs(fixed.results.landingX - results.landingX) > 0.1)
  const stalled = { dryMass: 2000, windSpeed: 0 }
  assert.throws(() => flight(stalled), /이륙/)
})

test('height shear is continuous at the floor and sampled on ascent and descent', () => {
  const p = { ...DEFAULT_ROCKET_PARAMS, windSpeed: 4 }
  close(windAt(p, 10), 4)
  close(windAt(p, 100), 4 * 10 ** 0.14)
  close(windAt(p, 0), windAt(p, 1))
  close(windAt({ ...p, windDirection: 180 }, 10), -4)
  const profile = flight(p)
  const uniform = flight({ ...p, windExponent: 0 })
  for (const point of profile.data) close(point.wind, windAt(p, point.altitude))
  assert.ok(uniform.data.every(point => point.wind === 4))
  assert.ok(Math.abs(uniform.results.landingX - profile.results.landingX) > 0.1)
})
