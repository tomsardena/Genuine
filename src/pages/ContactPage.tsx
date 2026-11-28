import React, { useState } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { SEOHead } from '../components/SEOHead';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Clock,
  ShieldCheck,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export const ContactPage: React.FC = () => {
  const { settings, whatsappLink, buildWhatsAppUrl, buildMailtoUrl } = useSiteSettings();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [travelers, setTravelers] = useState('2 Travelers (Couple)');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedBookingId, setSubmittedBookingId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setSubmitError('Please enter your full name.');
      return;
    }
    if (!email.trim() && !phone.trim()) {
      setSubmitError('Please provide an email address or WhatsApp/phone number.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmittedBookingId(null);

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          tourTitle: 'Custom Egyptian Itinerary Inquiry',
          date: travelDate || 'Flexible',
          travelers,
          notes: message.trim(),
          source: 'Contact Page Form',
        }),
      });
      const data = await response.json();
      if (response.ok && data?.success) {
        setSubmittedBookingId(data.bookingId || `GE-${Date.now().toString(36).toUpperCase()}`);
        setName('');
        setEmail('');
        setPhone('');
        setTravelDate('');
        setMessage('');
      } else {
        setSubmitError(
          data?.error || 'Could not submit inquiry right now. Please try WhatsApp or email directly.'
        );
      }
    } catch {
      setSubmitError('Network error while sending inquiry. Please try WhatsApp or email directly.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppDirect = () => {
    const url = buildWhatsAppUrl({
      tourTitle: 'General Travel Inquiry',
      date: travelDate,
      travelers,
      notes: name ? `From: ${name} (${email || phone}). ${message}` : message,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleEmailClientFallback = () => {
    const mailto = buildMailtoUrl({
      tourTitle: 'Custom Egyptian Itinerary Inquiry',
      name,
      date: travelDate,
      travelers,
      notes: `Email: ${email}\nPhone: ${phone}\nMessage: ${message}`,
    });
    window.location.href = mailto;
  };

  const contactJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    mainEntity: {
      '@type': 'TravelAgency',
      name: settings.companyName,
      telephone: [settings.primaryPhone, settings.secondaryPhone].filter(Boolean),
      email: settings.primaryEmail,
      address: {
        '@type': 'PostalAddress',
        streetAddress: settings.address,
        addressLocality: settings.city,
        addressCountry: 'EG',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: 25.6872,
        longitude: 32.6396,
      },
    },
  };

  return (
    <>
      <SEOHead
        title={`Contact ${settings.companyName} – Luxor Office, Telephone & WhatsApp`}
        description={`Get in touch with ${settings.companyName} in ${settings.city}, ${settings.country}. Contact our team at ${settings.address}, call ${settings.primaryPhone}, or inquire via WhatsApp.`}
        canonicalPath="/contact"
        jsonLd={contactJsonLd}
      />

      <div className="bg-[#FAF8F5] dark:bg-[#121110] min-h-screen py-8 text-stone-800 dark:text-stone-100 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-12">
          <Breadcrumbs items={[{ label: 'Contact Us' }]} />

          {/* Header */}
          <div className="space-y-3 border-b border-stone-200 dark:border-stone-800 pb-6">
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-400 uppercase tracking-widest font-serif block">
              Direct Traveler Assistance
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              Contact {settings.companyName}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 max-w-2xl leading-relaxed">
              Have questions about booking a private Nile cruise, custom temple excursion, or intercity transfer? Speak directly with our licensed team in {settings.city}.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Contact Information & Channels (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-6 sm:p-8 space-y-6 shadow-xs">
                <h2 className="font-serif text-xl font-bold text-stone-900 dark:text-stone-100 border-b border-stone-100 dark:border-stone-800 pb-3">
                  Authoritative Contact Details
                </h2>

                <div className="space-y-4 text-xs">
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-400 rounded-md shrink-0 mt-0.5">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="block text-stone-900 dark:text-stone-100 font-serif text-sm">
                        {settings.city} Office
                      </strong>
                      <span className="text-stone-600 dark:text-stone-300 leading-relaxed block mt-0.5">
                        {settings.address}, {settings.city}, {settings.country}
                      </span>
                      <span className="text-[11px] text-stone-400 dark:text-stone-500 block mt-0.5">
                        Close to the Nile Corniche &amp; Luxor Temple
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-400 rounded-md shrink-0 mt-0.5">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="block text-stone-900 dark:text-stone-100 font-serif text-sm">
                        Direct Telephones
                      </strong>
                      <a
                        href={`tel:${settings.primaryPhone.replace(/\s+/g, '')}`}
                        className="text-stone-700 dark:text-stone-300 hover:text-amber-800 dark:hover:text-amber-400 block mt-0.5 font-medium"
                      >
                        {settings.primaryPhone} (Primary &amp; WhatsApp)
                      </a>
                      {settings.secondaryPhone && (
                        <a
                          href={`tel:${settings.secondaryPhone.replace(/\s+/g, '')}`}
                          className="text-stone-700 dark:text-stone-300 hover:text-amber-800 dark:hover:text-amber-400 block mt-0.5 font-medium"
                        >
                          {settings.secondaryPhone} (Secondary Line)
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 rounded-md shrink-0 mt-0.5">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="block text-stone-900 dark:text-stone-100 font-serif text-sm">
                        Email Inquiries
                      </strong>
                      <a
                        href={`mailto:${settings.primaryEmail}`}
                        className="text-stone-700 dark:text-stone-300 hover:text-amber-800 dark:hover:text-amber-400 block mt-0.5"
                      >
                        {settings.primaryEmail}
                      </a>
                      {settings.salesEmail && (
                        <a
                          href={`mailto:${settings.salesEmail}`}
                          className="text-stone-700 dark:text-stone-300 hover:text-amber-800 dark:hover:text-amber-400 block mt-0.5"
                        >
                          {settings.salesEmail}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-400 rounded-md shrink-0 mt-0.5">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="block text-stone-900 dark:text-stone-100 font-serif text-sm">
                        Working Hours
                      </strong>
                      <span className="text-stone-600 dark:text-stone-300 block mt-0.5">
                        {settings.workingHours}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Instant WhatsApp Card */}
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg text-xs space-y-3">
                  <div className="flex items-center gap-2 text-emerald-950 dark:text-emerald-200 font-bold font-serif">
                    <MessageCircle className="w-4 h-4 fill-emerald-600 text-emerald-600 dark:fill-emerald-400 dark:text-emerald-400" />
                    <span>Fastest Response via WhatsApp</span>
                  </div>
                  <p className="text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed">
                    Planning a trip or needing an immediate airport transfer? Our operations team answers on WhatsApp within minutes.
                  </p>
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-md font-semibold text-xs transition-colors shadow-xs"
                  >
                    <MessageCircle className="w-4 h-4 fill-current" />
                    <span>Open WhatsApp Chat ({settings.primaryPhone})</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Inquiry Form (7 cols) */}
            <div className="lg:col-span-7">
              <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="space-y-1">
                  <span className="text-xs uppercase tracking-wider text-amber-800 dark:text-amber-400 font-semibold font-serif block">
                    Direct Traveler Form
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-stone-900 dark:text-stone-100">
                    Send Us Your Itinerary Request
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Submit your travel preferences directly to our Luxor operations desk—no prepayment required.
                  </p>
                </div>

                {submitError && (
                  <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                {submittedBookingId && (
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 rounded-lg text-xs border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-semibold text-sm">
                        Inquiry Received — Reference #{submittedBookingId}
                      </p>
                      <p className="leading-relaxed">
                        Our Luxor concierge team has received your request and will reply via email or WhatsApp within 12 hours. For urgent arrangements, message us on WhatsApp or email{' '}
                        <strong>{settings.primaryEmail}</strong>.
                      </p>
                    </div>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                        Full Name *
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        placeholder="e.g. John Miller"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 min-h-[44px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                        Email Address *
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        placeholder="e.g. john@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="contact-phone" className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                        Phone / WhatsApp Number
                      </label>
                      <input
                        id="contact-phone"
                        type="tel"
                        placeholder="e.g. +1 555 123 4567"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 min-h-[44px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-travelers" className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                        Number of Travelers
                      </label>
                      <select
                        id="contact-travelers"
                        value={travelers}
                        onChange={(e) => setTravelers(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 min-h-[44px]"
                      >
                        <option value="1 Solo Traveler">1 Solo Traveler</option>
                        <option value="2 Travelers (Couple)">2 Travelers (Couple)</option>
                        <option value="3-4 Travelers (Small Group)">3-4 Travelers</option>
                        <option value="5-8 Travelers">5-8 Travelers</option>
                        <option value="9+ Travelers">9+ Travelers</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-date" className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Estimated Travel Date / Arrival in Egypt
                    </label>
                    <input
                      id="contact-date"
                      type="date"
                      value={travelDate}
                      onChange={(e) => setTravelDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 min-h-[44px]"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Your Travel Plans, Destinations or Questions *
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      placeholder="Please let us know which tours, Nile cruises, or transfers you would like to arrange, your hotel in Luxor or Cairo, or any custom wishes..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-stone-300 dark:border-stone-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 resize-none min-h-[100px]"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row gap-3">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 py-3 px-5 min-h-[44px] bg-stone-900 hover:bg-stone-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white font-medium text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-[0.98] disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Submitting Request...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Send Inquiry to Concierge</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleWhatsAppDirect}
                      className="py-3 px-5 min-h-[44px] bg-[#25D366] hover:bg-[#20bd5a] text-white font-medium text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                    >
                      <MessageCircle className="w-4 h-4 fill-current" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleEmailClientFallback}
                      className="py-3 px-4 min-h-[44px] border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-medium text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Email App</span>
                    </button>
                  </div>
                </form>

                <div className="pt-4 border-t border-stone-100 dark:border-stone-800 flex items-start gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <p>
                    {settings.companyName} is a licensed local Egyptian travel provider. We respect your privacy and never distribute your contact details to third parties.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
