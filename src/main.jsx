import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
    createHashRouter,
    createRoutesFromElements,
    Route,
} from "react-router"
// The react-router/dom provider wires up ReactDOM.flushSync (used by useRunNavigation)
import { RouterProvider } from "react-router/dom"
// Fonts are bundled (not loaded from Google) so the game also works offline / inside itch.io
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import './styles/global.css'
import GameProvider from './game/GameProvider.jsx'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Organiser from './pages/Organiser.jsx'
import Battle from './pages/Battle.jsx'
import { ShopProtection, BattleProtection } from './components/RouteProtection.jsx'

const router = createHashRouter(
  createRoutesFromElements(
    <Route path="/" element={<Layout />} >
      <Route index element={<Home />} />
      <Route element={<ShopProtection />}>
        <Route path='/organiser' element={<Organiser />} />
      </Route>
      <Route element={<BattleProtection />}>
        <Route path='/battle' element={<Battle />} />
      </Route>
    </Route>
  )
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GameProvider>
      <RouterProvider router={router} />
    </GameProvider>
  </StrictMode>
)
