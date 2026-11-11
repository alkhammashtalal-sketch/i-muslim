// Runs scripts/i18n/native-swift.ts (vite-node passes no arguments to the script: the check is NATIVE_SWIFT_CHECK=1).
import { writeSwift } from './native-swift'

const bad = await writeSwift(process.env.NATIVE_SWIFT_CHECK === '1')
if (bad) process.exit(1)
