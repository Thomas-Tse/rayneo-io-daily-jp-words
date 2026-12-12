import type {SensorData} from 'rapp'

export type HeadGesture = 'tilt-left' | 'tilt-right' | 'nod' | 'look-up'

// Applied after the up-axis is chosen. Flip one to -1 if a device check
// runs the opposite command. Either vertical direction still counts as learnt.
export const PITCH_SIGN = 1
export const ROLL_SIGN = 1

const CALIBRATION_SAMPLES = 6
const ENTER_RAD = 0.42
const RELEASE_RAD = 0.18
const COOLDOWN_MS = 900
const HOLD_SAMPLES = 3

type Axis = 'x' | 'y' | 'z'

interface UpAxis {
  axis: Axis
  sign: 1 | -1
}

const upSum = {x: 0, y: 0, z: 0, n: 0}
let lockedUp: UpAxis | undefined

function validGravity(x: number, y: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false
  const magnitude = Math.hypot(x, y, z)
  return (magnitude >= 6 && magnitude <= 14) || (magnitude >= 0.6 && magnitude <= 1.4)
}

function detectUp(x: number, y: number, z: number): UpAxis {
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  const az = Math.abs(z)
  if (az >= ay && az >= ax) return {axis: 'z', sign: z >= 0 ? 1 : -1}
  if (ay >= ax) return {axis: 'y', sign: y >= 0 ? 1 : -1}
  return {axis: 'x', sign: x >= 0 ? 1 : -1}
}

// Pitch is the nod. Roll is the ear-to-shoulder tilt.
// The up axis is whichever way gravity points at rest, so both angles sit
// near zero instead of swinging on accelerometer noise.
export function poseFromAccel(x: number, y: number, z: number): {pitch: number, roll: number} | null {
  if (!validGravity(x, y, z)) return null
  if (!lockedUp) {
    upSum.x += x
    upSum.y += y
    upSum.z += z
    upSum.n += 1
    if (upSum.n < 8) return null
    lockedUp = detectUp(upSum.x / upSum.n, upSum.y / upSum.n, upSum.z / upSum.n)
  }
  const up = lockedUp
  let lateral = x
  let forward = y
  let vertical = z
  if (up.axis === 'z') {
    vertical = up.sign * z
    lateral = x
    forward = y
  } else if (up.axis === 'y') {
    vertical = up.sign * y
    lateral = x
    forward = -z
  } else {
    vertical = up.sign * x
    lateral = y
    forward = z
  }
  return {
    pitch: PITCH_SIGN * Math.atan2(forward, vertical),
    roll: ROLL_SIGN * Math.atan2(lateral, vertical),
  }
}

export function readPose(data: SensorData): {pitch: number, roll: number} | null {
  const accel = data.acceleration
  if (accel) return poseFromAccel(accel.x, accel.y, accel.z)
  if (data.quaternion || data.attitude) {
    try {
      const euler = data.convertToEuler()
      if (Number.isFinite(euler.x) && Number.isFinite(euler.z)) {
        return {pitch: PITCH_SIGN * euler.x, roll: ROLL_SIGN * euler.z}
      }
    } catch {
      return null
    }
  }
  return null
}

export class HeadGestures {
  private pitch0 = 0
  private roll0 = 0
  private count = 0
  private pitchSum = 0
  private rollSum = 0
  private ready = false
  private armed = true
  private lastMs = 0
  private hold = 0
  private held: HeadGesture | null = null

  get calibrating(): boolean {
    return !this.ready
  }

  push(pitch: number, roll: number, nowMs: number): HeadGesture | null {
    if (!this.ready) {
      this.pitchSum += pitch
      this.rollSum += roll
      this.count += 1
      if (this.count >= CALIBRATION_SAMPLES) {
        this.pitch0 = this.pitchSum / this.count
        this.roll0 = this.rollSum / this.count
        this.ready = true
      }
      return null
    }

    const pitchDelta = pitch - this.pitch0
    const rollDelta = roll - this.roll0
    const pitchAbs = Math.abs(pitchDelta)
    const rollAbs = Math.abs(rollDelta)
    if (Math.max(pitchAbs, rollAbs) < RELEASE_RAD) {
      this.armed = true
      this.hold = 0
      this.held = null
      return null
    }
    if (!this.armed || nowMs - this.lastMs < COOLDOWN_MS) return null

    let gesture: HeadGesture | null = null
    if (pitchAbs >= ENTER_RAD && pitchAbs >= rollAbs * 1.35) {
      gesture = pitchDelta > 0 ? 'nod' : 'look-up'
    } else if (rollAbs >= ENTER_RAD && rollAbs >= pitchAbs * 1.35) {
      gesture = rollDelta > 0 ? 'tilt-right' : 'tilt-left'
    }
    if (!gesture || gesture !== this.held) {
      this.held = gesture
      this.hold = gesture ? 1 : 0
      return null
    }
    this.hold += 1
    if (this.hold < HOLD_SAMPLES) return null
    this.armed = false
    this.hold = 0
    this.held = null
    this.lastMs = nowMs
    return gesture
  }
}
