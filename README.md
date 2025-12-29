# Model Rocket Flight Simulator

A web-based 2D rocket flight simulator that visualizes model rocket trajectories with realistic physics.

사용자가 로켓 파라미터를 입력하면 2D 비행 궤적을 시각적으로 보여주는 웹 애플리케이션입니다.

## Features

- **Real-time 2D Animation**: Canvas API with 60fps smooth animation
- **Physics Simulation**: Euler method numerical integration with thrust, gravity, and drag forces
- **Wind Effects**: Configurable wind speed and direction affecting trajectory
- **Engine Presets**: Pre-configured Estes engine specifications (A8, B6, C6, D12)
- **Interactive Controls**: Play/pause, speed control (0.5x-4x), timeline scrubbing
- **Visual Effects**: Parallax clouds, smoke/flame particles, parachute deployment
- **Data Visualization**: Real-time altitude, velocity, and trajectory charts

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Recharts** - Data visualization
- **Canvas API** - Animation rendering

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/rocketsimulator.git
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

The simulator uses Euler method numerical integration with the following forces:

### Forces Applied
- **Thrust**: `F_thrust` (during burn phase only)
- **Gravity**: `F = m × g` (g = 9.81 m/s²)
- **Drag**: `F_drag = 0.5 × ρ × v² × Cd × A` (ρ = 1.225 kg/m³)

### Flight Phases
1. **THRUST** - Engine burning, maximum acceleration
2. **COAST** - Engine burnout, ascending by inertia
3. **DESCENT** - Past apogee, falling with parachute
4. **LANDED** - Ground contact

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
│   └── useSimulation.ts     # Physics engine
├── types/
│   └── rocket.ts            # TypeScript definitions
├── App.tsx                  # Main layout
└── main.tsx                 # Entry point
```

## Engine Presets

| Engine | Thrust (N) | Burn Time (s) | Mass (g) |
|--------|-----------|---------------|----------|
| Estes A8-3 | 4.2 | 0.5 | 16.2 |
| Estes B6-4 | 5.2 | 0.85 | 18.4 |
| Estes C6-5 | 5.9 | 1.6 | 24.1 |
| Estes D12-5 | 16.8 | 1.6 | 44.0 |

## License

MIT License

## Acknowledgments

- NASA Rocket Flight Principles: https://www.grc.nasa.gov/www/k-12/rocket/guided.htm
- Drag Equation Reference: https://www.grc.nasa.gov/www/k-12/airplane/drageq.html
