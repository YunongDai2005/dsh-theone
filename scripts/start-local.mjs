import { start,checkRuntime } from './local-runtime.mjs'

checkRuntime()
start(['--profile','theone','--host','127.0.0.1','--port',process.env.THEONE_WEB_PORT || '3018','--no-open'])
