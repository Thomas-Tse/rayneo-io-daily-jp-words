import {
  Button,
  Column,
  Dimension,
  Scroll,
  Space,
  Text,
  UIScene,
  timers,
  type UI,
} from 'rapp'
import {allLine, done, levelLabel, levelLine, loadError, meaning, poseLine, reading, refreshFromStorage, selectLevel, todayLine, word} from './session'

const INK = 0xf4f7f6
const MUTED = 0x9aa8a4
const PAPER = 0x101614

export class PhoneLevelScene extends UIScene {
  private timer: ReturnType<typeof timers.setInterval> | undefined

  protected override onCreate(): void {
    this.timer = timers.setInterval(() => {
      void refreshFromStorage()
    }, 1000)
    this.container.registerSceneCleanup(() => {
      timers.clearInterval(this.timer)
    })
  }

  protected override buildContent(): UI {
    return Scroll({axis: 'vertical'}, [
      Column({}, [
        Text({res: '@strings/app_name'}).style({fontSize: 28, textColor: INK}),
        Space(6),
        Text({res: '@strings/phone_help'}).style({fontSize: 16, textColor: MUTED, width: Dimension.percent(1)}),
        Space(8),
        Text({str: poseLine}).style({fontSize: 22, textColor: INK, width: Dimension.percent(1)}),
        Space(4),
        Text({res: '@strings/word_credit'}).style({fontSize: 14, textColor: MUTED, width: Dimension.percent(1)}),
        Space(16),
        Text({str: levelLabel}).style({fontSize: 40, textColor: INK}),
        Space(8),
        Text({str: todayLine}).style({fontSize: 28, textColor: INK, width: Dimension.percent(1)}),
        Space(4),
        Text({str: levelLine}).style({fontSize: 20, textColor: INK, width: Dimension.percent(1)}),
        Space(4),
        Text({str: allLine}).style({fontSize: 20, textColor: INK, width: Dimension.percent(1)}),
        Space(16),
        this.levels(),
        Space(20),
        loadError.get() ? this.loadFailed() : done.get() ? this.finished() : this.currentWord(),
      ]).style({
        width: Dimension.percent(1),
        padding: 20,
      }),
    ]).style({
      width: Dimension.percent(1),
      height: Dimension.percent(1),
      background: PAPER,
    })
  }

  private levels(): UI {
    return Column({}, [
      this.levelButton('N5'),
      Space(8),
      this.levelButton('N4'),
      Space(8),
      this.levelButton('N3'),
      Space(8),
      this.levelButton('N2'),
      Space(8),
      this.levelButton('N1'),
    ]).style({width: Dimension.percent(1)})
  }

  private levelButton(level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1'): UI {
    return Button({label: level}).design({kind: 'secondary'}).style({
      width: Dimension.percent(1),
      height: 48,
      fontSize: 18,
    }).onClick(() => selectLevel(level))
  }

  private currentWord(): UI {
    return Column({}, [
      Text({str: word}).style({fontSize: 32, textColor: INK, width: Dimension.percent(1)}),
      Space(4),
      Text({str: reading}).style({fontSize: 18, textColor: MUTED, width: Dimension.percent(1)}),
      Space(2),
      Text({str: meaning}).style({fontSize: 18, textColor: INK, width: Dimension.percent(1)}),
    ])
  }

  private finished(): UI {
    return Text({res: '@strings/level_done'}).style({fontSize: 22, textColor: INK})
  }

  private loadFailed(): UI {
    return Text({res: '@strings/load_failed'}).style({fontSize: 22, textColor: INK, width: Dimension.percent(1)})
  }
}
