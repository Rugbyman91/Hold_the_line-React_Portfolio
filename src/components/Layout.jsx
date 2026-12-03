import { Outlet } from "react-router"
import Header from "./Header"
import Footer from "./Footer"
import RotateDevice from "./RotateDevice"
import { SvgDefs } from "./StatBadge"

export default function Layout(){
    return(
        <div className="layout">
            <SvgDefs />
            <Header />
            <main>
                <Outlet />
            </main>
            <Footer />
            <RotateDevice />
        </div>
    )
}
