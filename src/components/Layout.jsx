import { Outlet } from "react-router"
import Header from "./Header"
import Footer from "./Footer"
import RotateDevice from "./RotateDevice"

export default function Layout(){
    return(
        <div className="layout">
            <Header />
            <main>
                <Outlet />
            </main>
            <Footer />
            <RotateDevice />
        </div>
    )
}
