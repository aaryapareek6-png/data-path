import { createContext, useContext } from 'react'

// Shared things every screen needs: the progress "api", the language and sound setting.
export const AppCtx = createContext({ api: null, lang: 'en', sound: true })
export const useApp = () => useContext(AppCtx)
