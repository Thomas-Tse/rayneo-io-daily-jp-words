import {appContext} from 'rapp'
import {GlassesWordScene} from './GlassesWordScene'
import {PhoneLevelScene} from './PhoneLevelScene'
import {restore} from './session'

export async function main(argv: string[]): Promise<void> {
  void argv
  await restore()
  await appContext.runScene(GlassesWordScene, {on: 'glasses'})
  await appContext.runScene(PhoneLevelScene, {on: 'phone'})
}
