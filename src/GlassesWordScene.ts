import {
  Column,
  Dimension,
  IMUEvent,
  InputEvent,
  Space,
  Text,
  UIScene,
  resources,
  sensors,
  timers,
  type DesignTokenOverrides,
  type IMULease,
  type SensorData,
  type SensorSubscription,
  type UI,
} from 'rapp'
import {HeadGestures, poseFromAccel, readPose} from './headMotion'
import {done, loadError, markLearnt, markNotLearnt, meaning, poseLine, reading, statsLine, word} from './session'

const GREEN = 0x44ff66

export class GlassesWordScene extends UIScene {
  private stopped = false
  private headMissing = false
  private subscription: SensorSubscription | undefined
  private lease: IMULease | undefined
  private stopListening: (() => void) | undefined
  private motionSource: 'imu' | 'motion' | undefined
  private readonly gestures = new HeadGestures()

  protected override onCreate(): void {
    this.container.registerSceneCleanup(() => {
      this.stopped = true
      this.subscription?.cancel()
      this.stopListening?.()
      void this.lease?.stop()
    })
    poseLine.set(resources.getString('@strings/pose_wait'))
    void this.attachHead()
  }

  protected override onInputEvent(event: InputEvent): void {
    if (this.stopped || !(event instanceof IMUEvent)) return
    if (this.lease && event.streamId !== this.lease.streamId) return
    if (this.motionSource === 'motion') return
    const accel = event.accelerometer
    if (!accel) return
    this.motionSource = 'imu'
    const pose = poseFromAccel(accel.x, accel.y, accel.z)
    if (pose) this.applyPose(pose.pitch, pose.roll)
  }

  protected override designToken(): DesignTokenOverrides {
    return {
      colors: {
        primaryColor: GREEN,
        backgroundColor: 0x000000,
        textColor: GREEN,
        secondaryTextColor: GREEN,
        focusColor: GREEN,
      },
    }
  }

  protected override buildContent(): UI {
    return Column({align: 'center', justify: 'center'}, [
      loadError.get() ? this.errorView() : done.get() ? this.doneView() : this.cardView(),
    ]).style({
      width: Dimension.percent(1),
      height: Dimension.percent(1),
      padding: {left: 16, top: 8, right: 16, bottom: 8},
      background: 0x000000,
    })
  }

  private cardView(): UI {
    return Column({align: 'center', justify: 'center'}, [
      Text({align: 'center', str: statsLine, maxLines: 1}).style({
        width: Dimension.percent(1),
        fontSize: 18,
        textColor: GREEN,
      }),
      Space(6),
      Text({align: 'center', str: word, maxLines: 2}).style({
        width: Dimension.percent(1),
        fontSize: 26,
        textColor: GREEN,
      }),
      Space(4),
      Text({align: 'center', str: reading, maxLines: 2}).style({
        width: Dimension.percent(1),
        fontSize: 18,
        textColor: GREEN,
      }),
      Space(2),
      Text({align: 'center', str: meaning, maxLines: 2}).style({
        width: Dimension.percent(1),
        fontSize: 18,
        textColor: GREEN,
      }),
    ])
  }

  private errorView(): UI {
    return Text({align: 'center', res: '@strings/load_failed'}).style({
      width: Dimension.percent(1),
      fontSize: 26,
      textColor: GREEN,
    })
  }

  private doneView(): UI {
    return Column({align: 'center', justify: 'center'}, [
      Text({align: 'center', str: statsLine}).style({
        width: Dimension.percent(1),
        fontSize: 18,
        textColor: GREEN,
      }),
      Space(8),
      Text({align: 'center', res: '@strings/level_done'}).style({
        width: Dimension.percent(1),
        fontSize: 26,
        textColor: GREEN,
      }),
    ])
  }

  private async attachHead(): Promise<void> {
    this.stopListening = sensors.imu.onStopped(event => {
      if (this.stopped || event.target !== 'glasses') return
      if (this.motionSource === 'imu') this.markHeadMissing()
    })
    for (let attempt = 0; attempt < 4 && !this.stopped; attempt += 1) {
      if (!this.lease) await this.startImu()
      if (!this.subscription) await this.watchMotion()
      if (this.lease || this.subscription) return
      await timers.promises.setTimeout(500)
    }
    if (!this.stopped) this.markHeadMissing()
  }

  private async startImu(): Promise<void> {
    try {
      const caps = await sensors.imu.capabilities({target: 'glasses'})
      if (this.stopped || !caps.available || caps.source === 'none') return
      const components = (['accelerometer', 'gyroscope'] as const).filter(name => caps.components.includes(name))
      if (components.length === 0) return
      const coordinateFrame = caps.coordinateFrames.includes('device')
        ? 'device'
        : caps.coordinateFrames.includes('sensor')
          ? 'sensor'
          : 'device'
      const maxHz = Number.isFinite(caps.maxFrequencyHz) ? caps.maxFrequencyHz : 50
      const minHz = Number.isFinite(caps.minFrequencyHz) ? caps.minFrequencyHz : 1
      const frequencyHz = Math.max(minHz, Math.min(50, maxHz))
      const lease = await sensors.imu.start({
        target: 'glasses',
        components,
        coordinateFrame,
        frequencyHz,
      })
      if (this.stopped) {
        await lease.stop()
        return
      }
      this.lease = lease
    } catch {
      // The next attempt, or deviceMotion below, covers a channel that is not ready yet.
    }
  }

  private async watchMotion(): Promise<void> {
    try {
      const motion = await sensors.deviceMotion({kind: 'glasses'})
      if (this.stopped || motion === null) return
      const subscription = await motion.watch(data => this.onSample(data), 250)
      if (this.stopped) {
        subscription.cancel()
        return
      }
      this.subscription = subscription
    } catch {
      // IMU remains the glasses path when this sensor is absent.
    }
  }

  private onSample(data: SensorData): void {
    if (this.stopped || this.motionSource === 'imu') return
    const pose = readPose(data)
    if (!pose) return
    this.motionSource = 'motion'
    this.applyPose(pose.pitch, pose.roll)
  }

  private applyPose(pitch: number, roll: number): void {
    const gesture = this.gestures.push(pitch, roll, Date.now())
    if (!gesture || done.get() || loadError.get()) return
    if (gesture === 'nod' || gesture === 'look-up') {
      markLearnt()
      poseLine.set(resources.getString('@strings/learnt'))
      return
    }
    markNotLearnt()
    poseLine.set(resources.getString('@strings/not_learnt'))
  }

  private markHeadMissing(): void {
    this.headMissing = true
    poseLine.set(resources.getString('@strings/hint_no_head'))
  }
}
