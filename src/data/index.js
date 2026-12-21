import { MODULES } from './curriculum.js'
import { MORE_MODULES } from './curriculum_more.js'
import { EXTRA_MODULES } from './curriculum_extra.js'
import { CASES } from './cases.js'
import { CARDS } from './cards.js'
import { MOCKS } from './mocks.js'

export const ALL_MODULES = [...MODULES, ...MORE_MODULES, ...EXTRA_MODULES]
export const ALL_LESSONS = ALL_MODULES.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id, moduleTitle: m.title })))
export const ALL_CASES = CASES
export const FLASHCARDS = CARDS.map(([id, front, back]) => ({ id, front, back, tag: id.split('-')[0] }))
export const MOCK_PROMPTS = MOCKS
export const FIND_LESSON = (id) => ALL_LESSONS.find((l) => l.id === id)
export const FIND_MODULE = (id) => ALL_MODULES.find((m) => m.id === id)
export const FIND_CASE = (id) => ALL_CASES.find((c) => c.id === id)
