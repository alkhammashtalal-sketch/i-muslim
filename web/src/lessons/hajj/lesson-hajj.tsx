// «الحج والعمرة خطوة خطوة» in the app (add-on 0072-add160 §ب5): its renderer (lesson.js, the wudu lesson's for this
// lesson's data), the prayer lesson's companion in ihram, its stylesheet scoped to #lsn-hajj and its data
// (../hajj-data.json, scripts/lessons/hajj.mjs). A lazy chunk: loaded on /today/lesson/hajj only.
import type { Lang } from '../../../../shared/api'
import data from '../hajj-data.json'
import { LessonHost } from '../lesson-host'
import { mountLesson } from './lesson.js'
import '../lesson-app.css'
import '../lesson-buttons.css'
import './lesson.css'

export default function HajjLesson({ lang }: { lang: Lang }) {
  return <LessonHost id="hajj" lang={lang} data={data} mount={mountLesson} />
}
