"use client";

import { useUser } from "@/app/context/UserContext";
import { useDevice } from "@/app/context/DeviceContext";
import { useLibrary } from "@/app/context/LibraryContext";
import { deleteLocalUserAfterLogout } from "@/lib/db/services/user_service";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ErrorLogoutToast } from "./ErrorLogoutToast";


type LogOutButtonProps = {
    closeMenu: () => void;
}
export function LogOutButton({closeMenu}: Readonly<LogOutButtonProps>)
{   
    const [logoutToast, setLogoutToast] = useState(false);

    const {user, setUser} = useUser();
    const {setDevice} = useDevice();
    const {setItems} = useLibrary();
    const router = useRouter();

    useEffect(() => {
        if (!logoutToast) return;

        const timeoutId = window.setTimeout(() => {
            setLogoutToast(false);
        }, 5000);

        return () => window.clearTimeout(timeoutId);
    }, [logoutToast]);

    if(!user) return null;

    async function onPress() {
        const result = await deleteLocalUserAfterLogout();
        if(!result)
        {
            setLogoutToast(true);
            return;
        }
        closeMenu();
        setDevice(null);
        setItems([]);
        setUser(null);
        router.replace("/");

    }

    return (
    <>
    <button 
        onClick={onPress}
        className="flex gap-2 px-3 py-2.5 rounded-lg text-text-secondary 
        hover:bg-primary hover:text-text-primary transition-colors duration-200">
        <LogOut className="w-6 h-6"/>
        <p>Sign out</p>
    </button>

    {logoutToast && (
        <ErrorLogoutToast onClose={() => setLogoutToast(false)} />
    )}
    </>
    );
}
