import React, { useState } from 'react';
import { Link } from '../utils/router';
import { useTours } from '../context/ToursContext';
import { DESTINATIONS_DATA } from '../data/destinations';
import { FAQS_DATA } from '../data/faqs';
import { SITE_SETTINGS } from '../data/siteSettings';
import { TourCard } from '../components/TourCard';
import { InquiryModal } from '../components/InquiryModal';
import { SEOHead } from '../components/SEOHead';
import { OptimizedImage } from '../components/OptimizedImage';
import { CategoriesQuickAccess } from '../components/CategoriesQuickAccess';
import { GallerySection } from '../components/GallerySection';
import { ReviewsSection } from '../components/ReviewsSection';
import { REVIEW_STATS } from '../data/reviewsData';
import {
  Compass,
  Ship,
  Car,
  ChevronDown,
  ArrowRight,
  MessageCircle,
  Award,
  Sparkles,
  MapPin,
  Clock,
  ShieldCheck,
  Star,
  ExternalLink
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { tours } = useTours();
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  // Nile Cruises (e.g. Royal Ruby, Nile Premium)
  const nileCruises = tours.filter(t => t.category === 'Nile Cruises').slice(0, 3);

  // Top Land Excursions (Giza, Luxor West/East Bank, Abu Simbel)
  const topExcursions = tours.filter(t =>
    t.slug.includes('giza-pyramids') ||
    t.slug.includes('luxors-west-east') ||
    t.slug.includes('sunrise-hot-air-balloon') ||
    t.slug.includes('abu-simbel')
  ).slice(0, 4);

  // Private Transfers preview
  const transferTours = tours.filter(t => t.category === 'Private Transfers').slice(0, 3);

  const homeKeywords = [
    'Genuine Egypte',
    'Egypt private tours',
    'Nile River cruises',
    'Luxor Egypt tours',
    'Cairo Pyramids private tour',
    'Aswan and Abu Simbel excursion',
    'Dahabiya Nile cruise',
    'licensed Egyptologist guides',
    'Egypt travel agency'
  ].join(', ');

  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://genuineegypte.com/#website',
        url: 'https://genuineegypte.com/',
        name: 'Genuine Egypte',
        description: 'Authentic private Egypt tours, luxury Nile cruises, and intercity transfers led by licensed Egyptologists.',
        potentialAction: {
          '@type': 'SearchAction',
          target: 'https://genuineegypte.com/tours?search={search_term_string}',
          'query-input': 'required name=search_term_string'
        }
      },
      {
        '@type': 'TravelAgency',
        '@id': 'https://genuineegypte.com/#agency',
        name: 'Genuine Egypte',
        alternateName: 'Genuine Egypt Tours',
        url: 'https://genuineegypte.com/',
        logo: 'https://genuineegypte.com/assets/logo-final.svg',
        image: 'https://genuineegypte.com/images/6ebc7c41-a104-4c52-92eb-29654c8c63a8.jpg',
        description: 'Official website of Genuine Egypte: private tours, luxury Nile cruises, Cairo and Luxor excursions, and private transfers across Egypt led by licensed Egyptologists.',
        telephone: ['+201070335551', '+201022721263'],
        email: 'info@genuineegypte.com',
        address: {
          '@type': 'PostalAddress',
          streetAddress: '44 Khaled Ibn Al Waleed Street',
          addressLocality: 'Luxor',
          addressCountry: 'EG'
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 25.6872,
          longitude: 32.6396
        },
        priceRange: '$$',
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.95',
          reviewCount: '156',
          bestRating: '5'
        }
      }
    ]
  };

  return (
    <>
      <SEOHead
        title="Genuine Egypte | Travel Agency – Private Tours, Nile Cruises & Transfers"
        description="Official website of Genuine Egypte: private tours, luxury Nile cruises, Cairo and Luxor excursions, and private transfers across Egypt led by licensed Egyptologists."
        canonicalPath="/"
        ogImage="/images/6ebc7c41-a104-4c52-92eb-29654c8c63a8.jpg"
        ogImageAlt="Genuine Egypte Luxury Nile Cruises & Private Tours"
        ogType="website"
        keywords={homeKeywords}
        jsonLd={homeJsonLd}
      />

      {/* Hero Section */}
      <section className="relative min-h-[520px] sm:min-h-[580px] lg:min-h-[640px] flex items-center justify-center bg-stone-900 text-white overflow-hidden">
        {/* Background Image with Measured Contrast Scrim */}
        <div className="absolute inset-0 z-0">
          <OptimizedImage
            src="/images/6ebc7c41-a104-4c52-92eb-29654c8c63a8.jpg"
            alt="Genuine Egypte – authentic private tours and Nile cruise journeys"
            priority={true}
            sizes="100vw"
            className="w-full h-full object-cover object-center filter brightness-65"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141210] via-stone-950/60 to-black/40" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 text-center space-y-5 sm:space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 bg-amber-950/70 border border-amber-500/40 rounded-full text-amber-300 text-xs sm:text-sm font-semibold tracking-wide backdrop-blur-md shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Explore more, Plan less.</span>
          </div>

          <h1 className="font-serif text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight text-balance">
            We Know the Difference Between a Tourist & a Traveler
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base lg:text-lg text-stone-200 font-light leading-relaxed">
            Experience the living soul of ancient and modern Egypt. Private temple excursions, 5-star Nile cruises, and seamless overland transfers guided exclusively by certified licensed Egyptologists.
          </p>

          <div className="pt-3 sm:pt-4 flex flex-col xs:flex-row items-stretch xs:items-center justify-center gap-2.5 sm:gap-3.5 max-w-md xs:max-w-none mx-auto">
            <Link
              to="/tours"
              className="px-6 py-3 min-h-[44px] text-xs sm:text-sm font-semibold text-stone-900 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors shadow-md flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <span>Explore All Tours</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="https://wa.me/201070335551"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 min-h-[44px] text-xs sm:text-sm font-medium text-white bg-emerald-700/90 hover:bg-emerald-600 rounded-xl transition-colors backdrop-blur-xs flex items-center justify-center gap-2 border border-emerald-500/30 active:scale-[0.98]"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>WhatsApp Concierge</span>
            </a>
          </div>

          {/* Dual Verified Review Trust Badges */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
            <a
              href={REVIEW_STATS.tripAdvisor.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 hover:text-white hover:bg-emerald-900/80 transition-all backdrop-blur-md shadow-xs group min-h-[34px]"
            >
              <span className="w-2 h-2 rounded-full bg-[#00AA6C] animate-pulse" />
              <span className="font-semibold">Tripadvisor</span>
              <span className="text-amber-400 font-bold">5.0 ★★★★★</span>
              <span className="text-stone-300 text-[11px] hidden sm:inline">Luxor</span>
              <ExternalLink className="w-3 h-3 opacity-70 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <a
              href={REVIEW_STATS.google.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-950/70 border border-blue-500/40 text-blue-300 hover:text-white hover:bg-blue-900/80 transition-all backdrop-blur-md shadow-xs group min-h-[34px]"
            >
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              <span className="font-semibold">Google Reviews</span>
              <span className="text-amber-400 font-bold">5.0 ★★★★★</span>
              <span className="text-stone-300 text-[11px] hidden sm:inline">Exceptional</span>
              <ExternalLink className="w-3 h-3 opacity-70 group-hover:translate-x-0.5 transition-transform" />
            </a>

            <a
              href="#reviews"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-900/60 border border-stone-700/60 text-stone-300 hover:text-amber-400 hover:border-amber-500/50 transition-all backdrop-blur-md text-[11px] min-h-[34px]"
            >
              <span>Read Guest Stories ↓</span>
            </a>
          </div>

          {/* Key Trust Signals Bar */}
          <div className="pt-6 sm:pt-8 grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4 text-xs text-stone-300 border-t border-stone-700/50 max-w-3xl mx-auto">
            <div className="flex items-center justify-center gap-2 p-1.5 bg-stone-900/30 sm:bg-transparent rounded-lg">
              <Award className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-[11px] sm:text-xs">100% Egyptologist Guides</span>
            </div>
            <div className="flex items-center justify-center gap-2 p-1.5 bg-stone-900/30 sm:bg-transparent rounded-lg">
              <Ship className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-[11px] sm:text-xs">5-Star Nile Fleet</span>
            </div>
            <div className="flex items-center justify-center gap-2 p-1.5 bg-stone-900/30 sm:bg-transparent rounded-lg">
              <Car className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-[11px] sm:text-xs">Private A/C Transport</span>
            </div>
            <div className="flex items-center justify-center gap-2 p-1.5 bg-stone-900/30 sm:bg-transparent rounded-lg">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-[11px] sm:text-xs">No Rush Guarantee</span>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Quick Access Grid */}
      <CategoriesQuickAccess onOpenCustomInquiry={() => setInquiryModalOpen(true)} />

      {/* Featured Nile Cruises Section */}
      <section className="py-12 sm:py-16 lg:py-20 bg-stone-50 dark:bg-[#121110] border-b border-stone-200 dark:border-stone-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-amber-800 dark:text-amber-400 uppercase tracking-widest block font-serif">
                Signature River Expeditions
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                Luxury Nile River Cruises
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 max-w-xl">
                Sail between Luxor and Aswan aboard the prestigious Royal Ruby and Nile Premium ships, stopping at Kom Ombo, Edfu, and Philae.
              </p>
            </div>

            <Link
              to="/nile-cruises"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 transition-colors shrink-0"
            >
              <span>View All Nile Cruises</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {nileCruises.map((tour) => (
              <TourCard key={tour.id} tour={tour} />
            ))}
          </div>
        </div>
      </section>

      {/* Popular Private Excursions */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-amber-800 uppercase tracking-widest block font-serif">
                Iconic Ancient Wonders
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
                Featured Private Excursions
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 max-w-xl">
                Unrushed day tours led by licensed Egyptologists in Cairo, Luxor, and Aswan.
              </p>
            </div>

            <Link
              to="/tours"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 hover:text-amber-700 transition-colors shrink-0"
            >
              <span>Browse All Excursions</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {topExcursions.map((tour) => (
              <TourCard key={tour.id} tour={tour} />
            ))}
          </div>
        </div>
      </section>

      {/* Destinations Grid */}
      <section className="py-16 sm:py-20 bg-[#F4F1EA] border-t border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-semibold text-amber-800 uppercase tracking-widest block font-serif">
              Explore By Region
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
              Egypt&rsquo;s Iconic Destinations
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              From the monumental necropolises of Upper Egypt to the bustling streets of Cairo and Mediterranean Alexandria.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {DESTINATIONS_DATA.map((dest) => (
              <Link
                key={dest.id}
                to={`/destinations/${dest.slug}`}
                className="group relative rounded-lg overflow-hidden aspect-[4/3] bg-stone-900 shadow-xs border border-stone-200 flex flex-col justify-end p-6 text-white"
              >
                <img
                  src={dest.image}
                  alt={dest.name}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 filter brightness-70"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-900/40 to-transparent" />

                <div className="relative z-10 space-y-1">
                  <span className="text-[11px] text-amber-300 font-medium tracking-wide uppercase">
                    {dest.tagline}
                  </span>
                  <h3 className="font-serif text-xl font-bold text-white group-hover:text-amber-300 transition-colors">
                    {dest.name}
                  </h3>
                  <p className="text-xs text-stone-300 line-clamp-2 pt-1 font-light">
                    {dest.description}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs text-amber-300 font-semibold pt-2">
                    <span>View Tours</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Authentic Field Photography & Traveler Gallery */}
      <GallerySection maxItems={12} showAllLink={true} />

      {/* Verified Traveler Reviews & Testimonials from Tripadvisor & Google */}
      <ReviewsSection />

      {/* Private Transfers Section */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-amber-800 uppercase tracking-widest block font-serif">
                Seamless Overland Transit
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
                Private City & Airport Transfers
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 max-w-xl">
                Reliable, comfortable door-to-door transportation in private air-conditioned vehicles between Luxor, Aswan, Hurghada, and regional airports.
              </p>
            </div>

            <Link
              to="/private-transfers"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 hover:text-amber-700 transition-colors shrink-0"
            >
              <span>View All Transfer Routes</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {transferTours.map((tour) => (
              <TourCard key={tour.id} tour={tour} />
            ))}
          </div>
        </div>
      </section>

      {/* Founder Philosophy / Why Travel With Us */}
      <section className="py-16 sm:py-20 bg-[#161412] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="border-l-2 border-amber-500 pl-6 space-y-4">
            <span className="text-xs uppercase font-serif tracking-widest text-amber-400 block font-semibold">
              The Genuine Egypte Philosophy
            </span>
            <blockquote className="font-serif text-xl sm:text-2xl text-stone-100 italic leading-relaxed">
              &ldquo;The point is that we know the difference between a tourist and a traveler. We worked before with many agencies as Egyptologists, tour operators, and quality managers, and we met with thousands of travelers from all over the world. We grew tired of classical tour agency itineraries that put you in a rush with no reason. Because of that, we established Genuine Egypte to show you the real Egypt, our genuine life, culture, and ancient soul.&rdquo;
            </blockquote>
            <div className="pt-2 text-xs text-stone-400 font-sans">
              <strong className="text-amber-300 font-serif">Founders & Licensed Egyptologists</strong> — Genuine Egypte, Luxor
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-stone-800">
            <div className="space-y-2">
              <h4 className="font-serif text-sm font-bold text-amber-300">Certified Egyptologists Only</h4>
              <p className="text-xs text-stone-400 leading-relaxed">
                No scripted freelance handlers. Every tour is led by an accredited Egyptologist guide dedicated to sharing deep historical context.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-serif text-sm font-bold text-amber-300">Modern Air-Conditioned Fleets</h4>
              <p className="text-xs text-stone-400 leading-relaxed">
                Pristine private sedans and vans with professional tourist drivers, ensuring safety and comfort on desert and Nile Valley routes.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-serif text-sm font-bold text-amber-300">Customized, Unhurried Pace</h4>
              <p className="text-xs text-stone-400 leading-relaxed">
                You dictate the speed of your exploration. Linger in a pharaonic tomb, capture sunrise lighting, or savor local mint tea without rush.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs Section */}
      <section className="py-16 sm:py-20 bg-stone-50 border-t border-stone-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-8 space-y-10">
          <div className="text-center space-y-2">
            <span className="text-xs font-semibold text-amber-800 uppercase tracking-widest block font-serif">
              Practical Advice
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-xs sm:text-sm text-stone-600">
              Clear answers regarding bookings, Nile cruises, visas, and traveling in Egypt.
            </p>
          </div>

          <div className="space-y-3">
            {FAQS_DATA.slice(0, 5).map((faq, idx) => {
              const isOpen = expandedFaq === idx;
              return (
                <div
                  key={idx}
                  className="bg-white border border-stone-200 rounded-lg overflow-hidden transition-colors"
                >
                  <button
                    onClick={() => setExpandedFaq(isOpen ? null : idx)}
                    className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 font-serif text-sm font-bold text-stone-900 hover:text-amber-800 transition-colors"
                    aria-expanded={isOpen}
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-stone-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-amber-700' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 text-xs text-stone-600 leading-relaxed border-t border-stone-100 pt-3">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-center pt-2">
            <Link
              to="/faqs"
              className="text-xs font-semibold text-amber-900 hover:underline inline-flex items-center gap-1"
            >
              <span>View All Traveler FAQs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Inquiry & Contact Banner */}
      <section className="py-16 bg-stone-900 text-white text-center relative overflow-hidden">
        <div className="max-w-3xl mx-auto px-4 sm:px-8 space-y-6 relative z-10">
          <span className="text-xs uppercase tracking-widest text-amber-400 font-semibold font-serif">
            Direct Concierge Desk
          </span>
          <h2 className="font-serif text-2xl sm:text-4xl font-bold text-white tracking-tight">
            Ready to Plan Your Egyptian Adventure?
          </h2>
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-light">
            Contact our local Luxor team directly. Whether you need a private Nile cruise, a customized Cairo layover, or an overland desert transfer, we will reply within 12 hours with seasonal rates and personalized suggestions.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setInquiryModalOpen(true)}
              className="px-6 py-3 text-xs font-semibold text-stone-900 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors shadow-md"
            >
              Send Direct Inquiry
            </button>
            <a
              href="https://wa.me/201070335551"
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>WhatsApp +20 1070335551</span>
            </a>
          </div>
        </div>
      </section>

      <InquiryModal
        isOpen={inquiryModalOpen}
        onClose={() => setInquiryModalOpen(false)}
      />
    </>
  );
};
