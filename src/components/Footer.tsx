import React from 'react';
import { Link } from '../utils/router';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { FOOTER_SECTIONS } from '../data/navigation';
import { MapPin, Phone, Mail, MessageCircle, ShieldCheck, ExternalLink } from 'lucide-react';

export const Footer: React.FC = () => {
  const { settings, whatsappLink } = useSiteSettings();
  return (
    <footer className="bg-[#141210] text-stone-300 border-t border-stone-800 pt-12 sm:pt-16 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] sm:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Brand & Mission Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 sm:pb-12 border-b border-stone-800">
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="block w-full text-center group" aria-label="Genuine Egypte Home">
              <img
                src="/assets/logo-final.svg"
                alt="Genuine Egypte Emblem"
                className="mx-auto block h-24 sm:h-28 lg:h-32 w-auto object-contain bg-transparent transition-transform duration-300 group-hover:scale-105"
              />
            </Link>

            <p className="text-xs text-stone-400 leading-relaxed max-w-md">
              &ldquo;We know the difference between a tourist and a traveler.&rdquo; Established in Luxor by licensed Egyptologists and quality managers to offer unhurried, authentic cultural journeys across the Nile Valley, Cairo, and beyond.
            </p>

            <div className="pt-2 flex items-center gap-2 text-xs text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Licensed Egyptian Tour Operators · No Middlemen</span>
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8">
            {FOOTER_SECTIONS.map((section, idx) => (
              <div key={idx} className="space-y-3">
                <h4 className="text-xs font-semibold text-white tracking-wider uppercase font-serif">
                  {section.title}
                </h4>
                <ul className="space-y-2 text-xs text-stone-400">
                  {section.links.map((link, lIdx) => (
                    <li key={lIdx}>
                      <Link
                        to={link.href}
                        className="hover:text-amber-400 transition-colors line-clamp-1 py-0.5 block"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Contact Strip */}
        <div className="py-6 sm:py-8 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 border-b border-stone-800/80 text-xs">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-white font-medium">Luxor Headquarters</strong>
              <span className="text-stone-400">{settings.address}, {settings.city}, {settings.country}</span>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Phone className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-white font-medium">Direct Telephone & WhatsApp</strong>
              <a href={`tel:${settings.primaryPhone.replace(/\s+/g, '')}`} className="text-stone-400 hover:text-white block py-0.5">{settings.primaryPhone}</a>
              {settings.secondaryPhone && (
                <a href={`tel:${settings.secondaryPhone.replace(/\s+/g, '')}`} className="text-stone-400 hover:text-white block py-0.5">{settings.secondaryPhone}</a>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3 sm:col-span-2 md:col-span-1">
            <Mail className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-white font-medium">Inquiry Desk</strong>
              <a href={`mailto:${settings.primaryEmail}`} className="text-stone-400 hover:text-white block py-0.5">{settings.primaryEmail}</a>
              {settings.salesEmail && (
                <a href={`mailto:${settings.salesEmail}`} className="text-stone-400 hover:text-white block py-0.5">{settings.salesEmail}</a>
              )}
            </div>
          </div>
        </div>

        {/* Verified Review Authority Badges */}
        <div className="py-5 sm:py-6 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-stone-800/80 text-xs">
          <div className="flex items-center gap-2 text-stone-400 text-center sm:text-left">
            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Independent traveler verification on global review platforms:</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a
              href={settings.tripAdvisorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#00AA6C] hover:text-emerald-300 transition-colors font-medium group py-1"
            >
              <span>Tripadvisor (5.0 ★)</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 transition-transform" />
            </a>
            <span className="text-stone-700">·</span>
            <a
              href={settings.googleReviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-blue-400 hover:text-blue-300 transition-colors font-medium group py-1"
            >
              <span>Google Reviews (5.0 ★)</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-70 group-hover:translate-x-0.5 transition-transform" />
            </a>
          </div>
        </div>

        {/* Bottom Legal & Static Assurance */}
        <div className="pt-6 sm:pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500 text-center sm:text-left">
          <p>
            &copy; {new Date().getFullYear()} {settings.companyName}. All rights reserved.
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2">
            <Link to="/terms-conditions" className="hover:text-stone-300 transition-colors py-1">
              Terms & Conditions
            </Link>
            <Link to="/privacy-policy" className="hover:text-stone-300 transition-colors py-1">
              Privacy Policy
            </Link>
            <Link to="/faqs" className="hover:text-stone-300 transition-colors py-1">
              Travel FAQs
            </Link>
            <Link to="/admin" className="hover:text-stone-300 transition-colors py-1">
              Admin Portal
            </Link>
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors py-1 font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5 fill-current" />
              <span>WhatsApp Us</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
