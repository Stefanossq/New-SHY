'use client';
import React, { createContext, useContext, useRef, useState, ReactNode } from 'react';

type ToastType = 'success' | 'error' | 'info';

interface ToasterContextType {
    message: string | null;
    type: ToastType;
    showToast: (msg: string, type?: ToastType) => void;
    hideToast: () => void;
}

const ToasterContext = createContext<ToasterContextType | undefined>(undefined);

export const useToaster = () => {
    const context = useContext(ToasterContext);
    if (!context) throw new Error("useToaster must be used within ToasterProvider");
    return context;
};

export const ToasterProvider = ({ children }: { children: ReactNode }) => {
    const [message, setMessage] = useState<string | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [type, setType] = useState<ToastType>('info');

    const showToast = (msg: string, t: ToastType = 'info') => {
        setMessage(msg);
        setType(t);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setMessage(null), 4000);
    };

    const hideToast = () => setMessage(null);

    return (
        <ToasterContext.Provider value={{ message, type, showToast, hideToast }}>
            {children}
        </ToasterContext.Provider>
    );
};