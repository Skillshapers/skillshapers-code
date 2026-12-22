/// <reference types="vite/client" />
declare module "*.py?raw" { const s: string; export default s }
declare module "skulpt/dist/*.js?raw" { const s: string; export default s }
declare module "@micropython/micropython-webassembly-pyscript/micropython.mjs" { export function loadMicroPython(options: object): Promise<any> }
