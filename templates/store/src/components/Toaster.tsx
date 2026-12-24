'use client';
import { Cat } from '@/components/Traco';
import { useToaster } from '@/context/ToasterContext';

export default function Toaster() {
  const { message } = useToaster();
  return <div role="status">{message && <div className="pop"><p>{message}</p><Cat pose="espia" /></div>}</div>;
}
