import Image from "next/image"

// "Powered By" credit with the KEYDOS and Astra Consulting logos (site footer and login/signup pages)
export function PoweredBy({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-xs font-medium text-slate-500 ${className}`}>
      <span>Powered By:</span>
      <a href="https://www.kkeydos.com/" target="_blank" rel="noopener noreferrer">
        <Image src="/kkeydos.png" alt="KEYDOS" width={1164} height={828} className="h-12 w-auto" />
      </a>
      <span>&amp;</span>
      <Image src="/astra.webp" alt="Astra Consulting Corp" width={817} height={305} className="h-12 w-auto" />
    </div>
  )
}
