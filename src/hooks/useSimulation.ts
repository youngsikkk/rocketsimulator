import { useState } from 'react'
import { DEFAULT_ROCKET_PARAMS } from '../types/rocket'
import type { RocketParams } from '../types/rocket'
import { runSimulation } from '../simulation'

export function useSimulation() {
  const [flight, setFlight] = useState(() => runSimulation(DEFAULT_ROCKET_PARAMS))
  const [run, setRun] = useState({ id: 0, autoPlay: false })
  const [error, setError] = useState('')

  function simulate(params: RocketParams) {
    try {
      setFlight(runSimulation(params))
      setError('')
      setRun(prev => ({ id: prev.id + 1, autoPlay: true }))
    } catch (err) {
      setError(err instanceof Error ? err.message : '계산에 실패했습니다.')
    }
  }

  function reset() {
    setFlight(runSimulation(DEFAULT_ROCKET_PARAMS))
    setError('')
    setRun(prev => ({ id: prev.id + 1, autoPlay: false }))
  }

  return { ...flight, run, error, simulate, reset }
}
