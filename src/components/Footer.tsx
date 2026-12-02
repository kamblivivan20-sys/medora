import Link from "next/link";
import Logo from "@/components/Logo";
import { Lock } from "lucide-react";

interface ClinicInfo {
  name: string;
  location: string;
  address: string;
  phone: string;
  hours: string;
}

interface FooterProps {
  clinic?: ClinicInfo | null;
}

export default function Footer({ clinic }: FooterProps) {
  return (
    <footer className="bg-[#14181f] text-[#b4b8c2] pt-14 pb-10 border-t border-[#252b36] print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#252b36]">
          <div className="md:col-span-5 space-y-4">
            <Logo variant="dark" />
            <p className="text-xs text-[#9ca2ae] leading-relaxed max-w-sm">
              Independent clinics sharing a strictly isolated, end-to-end encrypted patient charting and appointment scheduling system.
            </p>
            <div className="inline-flex items-center space-x-1.5 text-[11px] text-[#8ab4be]">
              <Lock className="w-3.5 h-3.5" />
              <span>Zero Cross-Clinic Data Sharing</span>
            </div>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-white font-semibold mb-4 text-xs uppercase tracking-wider">
              Clinic Services
            </h4>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/clinic/register" className="hover:text-white transition text-[#8ab4be] font-medium inline-block py-1.5">
                  Launch a New Clinic
                </Link>
              </li>
              <li>
                <Link href="/clinic/login" className="hover:text-white transition inline-block py-1.5">
                  Clinic Coordinator Desk
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white transition inline-block py-1.5">
                  Patient Registration
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition inline-block py-1.5">
                  Patient Portal Sign In
                </Link>
              </li>
              <li>
                <Link href="/doctors" className="hover:text-white transition inline-block py-1.5">
                  Clinic Physicians Directory
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h4 className="text-white font-semibold mb-4 text-xs uppercase tracking-wider">
              Active Clinic Details
            </h4>
            {clinic ? (
              <div className="text-xs space-y-2 text-[#9ca2ae]">
                <p className="text-white font-medium">{clinic.name}</p>
                {clinic.location && (
                  <p className="text-[#8ab4be] font-medium">
                    {clinic.location} {clinic.address ? `· ${clinic.address}` : ""}
                  </p>
                )}
                {clinic.hours && <p>{clinic.hours}</p>}
                {clinic.phone && <p className="text-white font-mono pt-1">Tel: {clinic.phone}</p>}
              </div>
            ) : (
              <div className="text-xs space-y-2 text-[#9ca2ae]">
                <p className="text-white font-medium">Medora Clinic Network</p>
                <p>Select or register your clinic on the website to view branch hours & location.</p>
                <p>Each clinic’s records remain private to that branch.</p>
              </div>
            )}
          </div>
        </div>

        <div className="pt-8 text-xs text-[#727885] flex flex-col sm:flex-row justify-between items-center gap-3">
          <p>© {new Date().getFullYear()} Medora Platform. Strict per-clinic data isolation.</p>
          <p className="font-mono text-[11px]">AES-256-GCM · RSA-OAEP</p>
        </div>
      </div>
    </footer>
  );
}
