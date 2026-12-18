# Model Rocket Flight Simulator

A web-based 2D rocket flight simulator that visualizes model rocket trajectories with realistic physics.

사용자가 로켓 파라미터를 입력하면 2D 비행 궤적을 시각적으로 보여주는 웹 애플리케이션입니다.

## Features

- **Real-time 2D Animation**: Canvas API with 60fps smooth animation
- **Physics Simulation**: RK4 with propellant mass loss, air-relative drag and timed recovery
- **Wind Effects**: Configurable wind speed and direction affecting trajectory
- **Engine Presets**: Pre-configured Estes engine specifications (A8, B6, C6, D12)
- **Interactive Controls**: Play/pause, speed control (0.5x-4x), timeline scrubbing
- **Visual Effects**: Altitude scale, smoke/flame particles, parachute deployment
- **Data Visualization**: Real-time altitude, velocity, and trajectory charts

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Recharts** - Data visualization
- **Canvas API** - Animation rendering

## Getting Started

### Prerequisites

- Node.js 22.18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/youngsikkk/rocketsimulator.git
cd rocketsimulator

# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Build for Production

```bash
npm run build
npm run preview  # Preview production build
```

## Usage

1. **Select Engine Preset** or manually enter engine parameters
2. **Configure Rocket**: Set dry mass, diameter, drag coefficient
3. **Set Launch Angle**: 30° to 90° (90° = vertical)
4. **Add Wind** (optional): Set wind speed and direction
5. **Click "실행" (Execute)** to run simulation
6. **Use Controls**: Play/pause, adjust speed, scrub timeline

## Physics Model

The planar solver integrates position, velocity, pitch and pitch rate. Positive x points right and 90° is vertical. Gravity is 9.81 m/s² and air density is fixed at 1.225 kg/m³.

- Motor presets interpolate the NAR RASP samples in time and integrate each linear segment for consumed impulse and propellant fraction. The equal-impulse constant option keeps burn duration and mass identical for comparison. Manual motors use a constant thrust. The clock starts at ignition. The pad supports the rocket until thrust overcomes the load.
- With pitch enabled, the guide constrains motion to its axis until release. After release the model applies normal force at a fixed pressure-center offset, a restoring torque and linear pitch damping. The assumed inertia is that of a uniform cylinder. Length, stability margin, normal-force slope, damping and guide length are adjustable example values. The fixed option disables the guide and angular dynamics. Deployment switches to a vertically suspended body. Three-dimensional motion, changing pressure centers, stall and inflation transients are outside the model.
- Wind follows a [power law](https://docs.nrel.gov/docs/fy13osti/56409.pdf#page=33) relative to 10 m. The height floor is 1 m, the default exponent is 0.14 and zero gives uniform wind. The same signed wind enters all RK4 stages, including recovery.

RK4 steps are at most 0.01 s, shortened for strong drag and split at thrust-curve knots, guide exit, burnout and ejection. The solver locates apogee and first ground contact by bisection. The final speed is just before contact. With recovery enabled, ejection occurs after the chosen delay from burnout, even during ascent. The deployed drag per unit mass is calibrated to the still-air terminal speed (default 5 m/s), bounded below by body drag. The speed plot includes horizontal drift. Runs exceeding the calculation limit return an error.

Run `npm test` to check wind symmetry, vacuum results, preset timing, recovery and landing.

## Project Structure

```
src/
├── components/
│   ├── InputPanel.tsx       # Parameter input form
│   ├── LaunchAnimation.tsx  # Canvas animation (main visual)
│   ├── AnimationControls.tsx# Playback controls
│   ├── SimulationChart.tsx  # Recharts graphs
│   └── ResultsSummary.tsx   # Results display
├── hooks/
│   └── useSimulation.ts     # Flight state
├── motors.ts                # NAR samples, interpolation and impulse
├── simulation.ts            # RK4 solver
├── types/
│   └── rocket.ts            # TypeScript definitions
├── App.tsx                  # Main layout
└── main.tsx                 # Entry point
```

## Engine Presets

NAR Standards & Testing published RASP approximations of static tests. Loaded masses match the indicated delay variants. Ejection delays use nominal engine suffixes and can be edited. Values below are rounded.

| Engine | Impulse (N·s) | Burn (s) | Loaded mass (g) | Propellant (g) | Delay (s) |
|---|---:|---:|---:|---:|---:|
| [A8-3](https://www.thrustcurve.org/motors/cert/62e1472fd917b20004b6c82c/A8.pdf#page=2) | 2.32 | 0.73 | 16.7 | 3.3 | 3 |
| [B6-4](https://www.thrustcurve.org/motors/cert/60c63bfdb5bc370004713ea9/B6.pdf#page=2) | 4.33 | 0.86 | 19.1 | 5.6 | 4 |
| [C6-5](https://www.thrustcurve.org/motors/cert/62e14a0ad917b20004b6c840/C6.pdf#page=2) | 8.82 | 1.86 | 24.0 | 10.8 | 5 |
| [D12-5](https://www.thrustcurve.org/motors/cert/62e14acfd917b20004b6c844/D12.pdf#page=2) | 16.84 | 1.65 | 45.2 | 21.1 | 5 |

## License

MIT License

## Acknowledgments

- NASA Rocket Flight Principles: https://www.grc.nasa.gov/www/k-12/rocket/guided.htm
- Drag Equation Reference: https://www.grc.nasa.gov/www/k-12/airplane/drageq.html
