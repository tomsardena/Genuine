import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  Star,
  Image as ImageIcon,
  DollarSign,
  FileText,
  Info,
  Car,
  AlertCircle,
} from 'lucide-react';
import type {
  TourItem,
  TourCategory,
  TourItineraryItem,
  TransferVehicleOption,
} from '../data/tours';

export const ALL_TOUR_CATEGORIES: TourCategory[] = [
  'Nile Cruises',
  'Dahabiya Nile Cruises',
  'Lake Nasser Cruises',
  'Egypt Vacation Packages',
  'Cairo & Giza Tours',
  'Cairo Tours',
  'Luxor & Upper Egypt',
  'Luxor Tours',
  'Aswan Tours',
  'Hurghada Tours',
  'Sharm El Sheikh Tours',
  'Marsa Alam Tours',
  'Dahab Tours',
  'Alexandria Tours',
  'Abu Simbel Excursions',
  'Shore Excursions',
  'Private Transfers',
  'Hot Air Balloon',
  'Day Tours',
  'Egypt Tours',
];

const QUICK_LOCAL_IMAGES: Array<{ label: string; path: string }> = [
  { label: 'Luxor Private Tour', path: '/images/tours/Luxor-Private-Tour-4.webp' },
  { label: 'Standard Nile Cruise', path: '/images/tours/standard-nile-cruises.webp' },
  { label: 'Deluxe Nile Cruise', path: '/images/tours/deluxe-nile-cruises.webp' },
  { label: 'Luxury Nile Cruise', path: '/images/tours/luxury-nile-cruise.webp' },
  { label: 'Dahabiya Sailing', path: '/images/tours/luxury-dahabiya-nile-cruise-sailing.webp' },
  { label: 'Abu Simbel Temples', path: '/images/tours/ABU-SIMBEL-10.webp' },
  { label: 'Kom Ombo Temple', path: '/images/tours/KOM-OMBO-1-1-1.webp' },
  { label: 'Hurghada & Red Sea', path: '/images/tours/11-21.webp' },
  { label: 'Luxor Hot Air Balloon', path: '/images/tours/New-Project-2025-06-24T153559.658-1.webp' },
  { label: 'Private Transfer Vehicle', path: '/images/tours/New-Project-2026-01-27T143452.563-600x540.webp' },
];

type FormTab = 'core' | 'pricing' | 'content' | 'media';

interface AdminTourFormModalProps {
  isOpen: boolean;
  editingTour: TourItem | null;
  token: string;
  onClose: () => void;
  onSaved: (tour: TourItem, isNew: boolean, storageMode?: string) => void;
  onUnauthorized: () => void;
}

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

interface StringListEditorProps {
  label: string;
  items: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}

const StringListEditor: React.FC<StringListEditorProps> = ({
  label,
  items,
  placeholder,
  onChange,
}) => {
  const [draft, setDraft] = useState('');

  const addItem = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
        {label}
      </label>
      <div className="space-y-1.5">
        {items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={item}
              onChange={(e) => {
                const next = [...items];
                next[idx] = e.target.value;
                onChange(next);
              }}
              className="flex-1 min-h-[40px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-1.5 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              aria-label={`Remove ${label} item`}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-red-600 hover:border-red-300 dark:hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-h-[40px] rounded-lg border border-dashed border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/60 px-3 py-1.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none"
        />
        <button
          type="button"
          onClick={addItem}
          className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:border-amber-600 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>
    </div>
  );
};

export const AdminTourFormModal: React.FC<AdminTourFormModalProps> = ({
  isOpen,
  editingTour,
  token,
  onClose,
  onSaved,
  onUnauthorized,
}) => {
  const isEditing = Boolean(editingTour);
  const [activeTab, setActiveTab] = useState<FormTab>('core');
  const [slugTouched, setSlugTouched] = useState(false);

  // Core info
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<TourCategory>('Day Tours');
  const [subCategory, setSubCategory] = useState('');
  const [destination, setDestination] = useState('');
  const [duration, setDuration] = useState('');
  const [meetingPoint, setMeetingPoint] = useState('');
  const [featured, setFeatured] = useState(false);

  // Pricing & vehicles
  const [pricingBasis, setPricingBasis] = useState<'per-adult' | 'per-vehicle' | 'custom-quote'>('per-adult');
  const [priceInput, setPriceInput] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [priceUnit, setPriceUnit] = useState('/ adult');
  const [priceNote, setPriceNote] = useState('');
  const [priceStatus, setPriceStatus] = useState<'' | 'confirmed' | 'provisional-benchmark'>('');
  const [priceSourceUrl, setPriceSourceUrl] = useState('');
  const [priceVerifiedAt, setPriceVerifiedAt] = useState('');
  const [vehicleOptions, setVehicleOptions] = useState<TransferVehicleOption[]>([]);

  // Content & itinerary
  const [shortDescription, setShortDescription] = useState('');
  const [overview, setOverview] = useState('');
  const [highlights, setHighlights] = useState<string[]>([]);
  const [inclusions, setInclusions] = useState<string[]>([]);
  const [exclusions, setExclusions] = useState<string[]>([]);
  const [optionalExtras, setOptionalExtras] = useState<string[]>([]);
  const [itinerary, setItinerary] = useState<TourItineraryItem[]>([]);

  // Media & related
  const [mainImage, setMainImage] = useState('/images/tours/Luxor-Private-Tour-4.webp');
  const [images, setImages] = useState<string[]>([]);
  const [relatedSlugsText, setRelatedSlugsText] = useState('');

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab('core');
    setErrorMsg(null);
    setSubmitting(false);

    if (editingTour) {
      setSlugTouched(true);
      setTitle(editingTour.title || '');
      setSlug(editingTour.slug || '');
      setCategory(editingTour.category || 'Day Tours');
      setSubCategory(editingTour.subCategory || '');
      setDestination(editingTour.destination || '');
      setDuration(editingTour.duration || '');
      setMeetingPoint(editingTour.meetingPoint || '');
      setFeatured(Boolean(editingTour.featured));

      const inferredBasis =
        editingTour.pricingBasis ||
        (editingTour.price !== null
          ? editingTour.category === 'Private Transfers'
            ? 'per-vehicle'
            : 'per-adult'
          : 'custom-quote');
      setPricingBasis(inferredBasis);
      setPriceInput(editingTour.price !== null && editingTour.price !== undefined ? String(editingTour.price) : '');
      setCurrency(editingTour.currency || 'USD');
      setPriceUnit(
        editingTour.priceUnit ||
          (inferredBasis === 'per-vehicle' ? '/ vehicle' : inferredBasis === 'per-adult' ? '/ adult' : '')
      );
      setPriceNote(editingTour.priceNote || '');
      setPriceStatus(editingTour.priceStatus || '');
      setPriceSourceUrl(editingTour.priceSourceUrl || '');
      setPriceVerifiedAt(editingTour.priceVerifiedAt || '');
      setVehicleOptions(
        Array.isArray(editingTour.vehicleOptions)
          ? editingTour.vehicleOptions.map((v) => ({ ...v }))
          : []
      );

      setShortDescription(editingTour.shortDescription || '');
      setOverview(editingTour.overview || '');
      setHighlights(Array.isArray(editingTour.highlights) ? [...editingTour.highlights] : []);
      setInclusions(Array.isArray(editingTour.inclusions) ? [...editingTour.inclusions] : []);
      setExclusions(Array.isArray(editingTour.exclusions) ? [...editingTour.exclusions] : []);
      setOptionalExtras(Array.isArray(editingTour.optionalExtras) ? [...editingTour.optionalExtras] : []);
      setItinerary(
        Array.isArray(editingTour.itinerary)
          ? editingTour.itinerary.map((step) => ({ ...step }))
          : []
      );

      setMainImage(editingTour.mainImage || '/images/tours/Luxor-Private-Tour-4.webp');
      setImages(Array.isArray(editingTour.images) ? [...editingTour.images] : []);
      setRelatedSlugsText(
        Array.isArray(editingTour.relatedSlugs) ? editingTour.relatedSlugs.join(', ') : ''
      );
    } else {
      setSlugTouched(false);
      setTitle('');
      setSlug('');
      setCategory('Day Tours');
      setSubCategory('');
      setDestination('Luxor');
      setDuration('Full Day (8 hours)');
      setMeetingPoint('Hotel, airport, or Nile cruise lobby pickup');
      setFeatured(false);

      setPricingBasis('per-adult');
      setPriceInput('');
      setCurrency('USD');
      setPriceUnit('/ adult');
      setPriceNote('');
      setPriceStatus('');
      setPriceSourceUrl('');
      setPriceVerifiedAt('');
      setVehicleOptions([]);

      setShortDescription('');
      setOverview('');
      setHighlights([
        'Private licensed Egyptologist tour guide',
        'Modern air-conditioned private vehicle',
        'Flexible pacing tailored to your schedule',
      ]);
      setInclusions([
        'Hotel pickup and drop-off',
        'Licensed English-speaking Egyptologist guide',
        'Private air-conditioned vehicle & bottled water',
      ]);
      setExclusions(['Gratuities (optional)', 'Personal expenses']);
      setOptionalExtras([]);
      setItinerary([
        {
          title: 'Morning Pickup & Guided Exploration',
          description: 'Meet your Egyptologist guide at your hotel or cruise ship and depart in a private air-conditioned vehicle.',
        },
      ]);

      setMainImage('/images/tours/Luxor-Private-Tour-4.webp');
      setImages(['/images/tours/Luxor-Private-Tour-4.webp']);
      setRelatedSlugsText('');
    }
  }, [isOpen, editingTour]);

  if (!isOpen) return null;

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!isEditing && !slugTouched) {
      setSlug(toSlug(nextTitle));
    }
  };

  const handlePricingBasisChange = (basis: 'per-adult' | 'per-vehicle' | 'custom-quote') => {
    setPricingBasis(basis);
    if (basis === 'custom-quote') {
      setPriceInput('');
      setPriceUnit('');
    } else if (basis === 'per-vehicle') {
      if (!priceUnit || priceUnit === '/ adult') setPriceUnit('/ vehicle');
    } else if (basis === 'per-adult') {
      if (!priceUnit || priceUnit === '/ vehicle') setPriceUnit('/ adult');
    }
  };

  const addVehicleOption = () => {
    setVehicleOptions([
      ...vehicleOptions,
      {
        vehicleType: 'Sedan',
        capacity: '1–3 passengers',
        maxPassengers: 3,
        price: 25,
        currency: 'USD',
        isDefault: vehicleOptions.length === 0,
      },
    ]);
  };

  const moveItineraryStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= itinerary.length) return;
    const next = [...itinerary];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed);
    setItinerary(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setActiveTab('core');
      setErrorMsg('Tour title is required.');
      return;
    }
    if (!destination.trim()) {
      setActiveTab('core');
      setErrorMsg('Destination is required.');
      return;
    }
    if (!duration.trim()) {
      setActiveTab('core');
      setErrorMsg('Duration is required.');
      return;
    }

    let parsedPrice: number | null = null;
    if (pricingBasis !== 'custom-quote') {
      if (priceInput.trim() !== '') {
        const num = Number(priceInput);
        if (!Number.isFinite(num) || num <= 0) {
          setActiveTab('pricing');
          setErrorMsg('Price must be greater than $0 or switch Pricing Basis to Custom Quote.');
          return;
        }
        parsedPrice = num;
      }
    }

    const parsedRelatedSlugs = relatedSlugsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Record<string, unknown> = {
      ...(editingTour || {}),
      title: title.trim(),
      slug: (slug.trim() ? toSlug(slug) : toSlug(title)),
      category,
      subCategory: subCategory.trim() || undefined,
      destination: destination.trim(),
      duration: duration.trim(),
      meetingPoint: meetingPoint.trim(),
      featured,
      pricingBasis,
      price: parsedPrice,
      currency: currency.trim() || 'USD',
      priceUnit: pricingBasis === 'custom-quote' ? undefined : priceUnit.trim() || undefined,
      priceNote: priceNote.trim(),
      priceStatus: priceStatus || undefined,
      priceSourceUrl: priceSourceUrl.trim() || undefined,
      priceVerifiedAt: priceVerifiedAt.trim() || undefined,
      vehicleOptions: vehicleOptions.length > 0 ? vehicleOptions : undefined,
      shortDescription: shortDescription.trim(),
      overview: overview.trim(),
      highlights,
      inclusions,
      exclusions,
      optionalExtras: optionalExtras.length > 0 ? optionalExtras : undefined,
      itinerary,
      mainImage: mainImage.trim(),
      images: images.length > 0 ? images : [mainImage.trim()],
      relatedSlugs: parsedRelatedSlugs,
    };

    setSubmitting(true);
    try {
      const endpoint = isEditing ? `/api/admin/tours/${encodeURIComponent(editingTour!.id)}` : '/api/admin/tours';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        onUnauthorized();
        return;
      }

      const data = await res.json();
      if (!res.ok || !data?.success || !data.tour) {
        setErrorMsg(data?.error || 'Could not save tour changes.');
        return;
      }

      onSaved(data.tour as TourItem, !isEditing, data.storageMode);
      onClose();
    } catch {
      setErrorMsg('Network error while saving tour.');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: FormTab; label: string; icon: React.ReactNode }> = [
    { id: 'core', label: 'Core Info', icon: <Info className="w-4 h-4" /> },
    { id: 'pricing', label: 'Pricing & Vehicles', icon: <DollarSign className="w-4 h-4" /> },
    { id: 'content', label: 'Itinerary & Lists', icon: <FileText className="w-4 h-4" /> },
    { id: 'media', label: 'Images & Related', icon: <ImageIcon className="w-4 h-4" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-tour-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {isEditing ? `Editing ${editingTour?.id}` : 'Create Catalog Record'}
            </p>
            <h2
              id="admin-tour-modal-title"
              className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100 truncate"
            >
              {isEditing ? editingTour?.title : 'Add New Tour / Excursion / Transfer'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-1 px-4 pt-3 border-b border-stone-200 dark:border-stone-800 overflow-x-auto bg-white dark:bg-stone-900">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[42px] px-3.5 py-2 inline-flex items-center gap-2 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  active
                    ? 'border-amber-600 text-amber-700 dark:text-amber-400'
                    : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {errorMsg && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: CORE INFO */}
            {activeTab === 'core' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Grand Egyptian Museum (GEM) Private Tour"
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    URL Slug *
                  </label>
                  <div className="flex items-center rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 overflow-hidden">
                    <span className="px-3 text-xs text-stone-500 border-r border-stone-200 dark:border-stone-800 select-none">
                      /booking/
                    </span>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(e.target.value);
                      }}
                      placeholder="auto-generated-from-title"
                      className="flex-1 min-h-[42px] bg-transparent px-3 py-2 text-sm font-mono text-stone-900 dark:text-stone-100 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TourCategory)}
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  >
                    {ALL_TOUR_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    SubCategory (Optional)
                  </label>
                  <input
                    type="text"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    list="subcategory-presets"
                    placeholder="e.g. Standard Nile Cruises, Deluxe Nile Cruises"
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                  <datalist id="subcategory-presets">
                    <option value="Standard Nile Cruises" />
                    <option value="Deluxe Nile Cruises" />
                    <option value="Luxury Nile Cruises" />
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Destination *
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g. Cairo & Giza, Luxor, Hurghada"
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Duration *
                  </label>
                  <input
                    type="text"
                    required
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. Full Day (8 hours) or 3 Nights 4 Days"
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Meeting Point / Pickup Details
                  </label>
                  <input
                    type="text"
                    value={meetingPoint}
                    onChange={(e) => setMeetingPoint(e.target.value)}
                    placeholder="Hotel, airport, or Nile cruise dock pickup"
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <label className="flex items-center gap-3 p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={featured}
                      onChange={(e) => setFeatured(e.target.checked)}
                      className="w-4 h-4 accent-amber-600 rounded"
                    />
                    <div className="flex items-center gap-2">
                      <Star className={`w-4 h-4 ${featured ? 'text-amber-500 fill-amber-500' : 'text-stone-400'}`} />
                      <div>
                        <span className="block text-sm font-semibold text-stone-900 dark:text-stone-100">
                          Feature on Homepage
                        </span>
                        <span className="block text-xs text-stone-500 dark:text-stone-400">
                          Include this program in featured highlights and top recommendations.
                        </span>
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* TAB 2: PRICING & VEHICLES */}
            {activeTab === 'pricing' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Pricing Basis
                    </label>
                    <select
                      value={pricingBasis}
                      onChange={(e) =>
                        handlePricingBasisChange(
                          e.target.value as 'per-adult' | 'per-vehicle' | 'custom-quote'
                        )
                      }
                      className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                    >
                      <option value="per-adult">Fixed / Starting Per Adult</option>
                      <option value="per-vehicle">Per Vehicle (Transfers)</option>
                      <option value="custom-quote">Custom Quote on Request</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Price ({currency || 'USD'})
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      disabled={pricingBasis === 'custom-quote'}
                      value={pricingBasis === 'custom-quote' ? '' : priceInput}
                      onChange={(e) => setPriceInput(e.target.value)}
                      placeholder={pricingBasis === 'custom-quote' ? 'Custom Quote' : 'e.g. 78'}
                      className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm tabular-nums text-stone-900 dark:text-stone-100 disabled:opacity-50 focus:border-amber-600 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Price Unit Label
                    </label>
                    <input
                      type="text"
                      disabled={pricingBasis === 'custom-quote'}
                      value={pricingBasis === 'custom-quote' ? '' : priceUnit}
                      onChange={(e) => setPriceUnit(e.target.value)}
                      placeholder="/ adult or / vehicle"
                      className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 disabled:opacity-50 focus:border-amber-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Price Status
                    </label>
                    <select
                      value={priceStatus}
                      onChange={(e) =>
                        setPriceStatus(
                          e.target.value as '' | 'confirmed' | 'provisional-benchmark'
                        )
                      }
                      className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                    >
                      <option value="">Default / Unspecified</option>
                      <option value="confirmed">Confirmed Rate</option>
                      <option value="provisional-benchmark">Provisional Benchmark</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Currency
                    </label>
                    <input
                      type="text"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      placeholder="USD"
                      className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Price Note
                  </label>
                  <input
                    type="text"
                    value={priceNote}
                    onChange={(e) => setPriceNote(e.target.value)}
                    placeholder="e.g. Custom private quote based on travel dates & party size"
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Reference URL (Optional)
                    </label>
                    <input
                      type="url"
                      value={priceSourceUrl}
                      onChange={(e) => setPriceSourceUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Verified Date (Optional)
                    </label>
                    <input
                      type="text"
                      value={priceVerifiedAt}
                      onChange={(e) => setPriceVerifiedAt(e.target.value)}
                      placeholder="YYYY-MM-DD"
                      className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Vehicle Options */}
                <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Car className="w-4 h-4 text-amber-600" />
                      <div>
                        <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          Vehicle Tiers (Private Transfers)
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-stone-400">
                          Optional selectable Sedan / Minivan rates per vehicle one-way.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={addVehicleOption}
                      className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:border-amber-600 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Vehicle Tier</span>
                    </button>
                  </div>

                  {vehicleOptions.length === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-stone-400 italic">
                      No multi-vehicle tiers configured for this item.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {vehicleOptions.map((opt, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-2 sm:grid-cols-12 gap-2 p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 items-end"
                        >
                          <div className="col-span-2 sm:col-span-3 space-y-1">
                            <label className="block text-[11px] font-medium text-stone-500">Vehicle Type</label>
                            <input
                              type="text"
                              value={opt.vehicleType}
                              onChange={(e) => {
                                const next = [...vehicleOptions];
                                next[idx] = { ...next[idx], vehicleType: e.target.value };
                                setVehicleOptions(next);
                              }}
                              placeholder="Sedan"
                              className="w-full min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1 text-xs text-stone-900 dark:text-stone-100"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-3 space-y-1">
                            <label className="block text-[11px] font-medium text-stone-500">Capacity Label</label>
                            <input
                              type="text"
                              value={opt.capacity}
                              onChange={(e) => {
                                const next = [...vehicleOptions];
                                next[idx] = { ...next[idx], capacity: e.target.value };
                                setVehicleOptions(next);
                              }}
                              placeholder="1–3 passengers"
                              className="w-full min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1 text-xs text-stone-900 dark:text-stone-100"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-2 space-y-1">
                            <label className="block text-[11px] font-medium text-stone-500">Max Pax</label>
                            <input
                              type="number"
                              min="1"
                              value={opt.maxPassengers}
                              onChange={(e) => {
                                const next = [...vehicleOptions];
                                next[idx] = { ...next[idx], maxPassengers: Number(e.target.value) || 1 };
                                setVehicleOptions(next);
                              }}
                              className="w-full min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1 text-xs tabular-nums text-stone-900 dark:text-stone-100"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-2 space-y-1">
                            <label className="block text-[11px] font-medium text-stone-500">Price (USD)</label>
                            <input
                              type="number"
                              min="1"
                              value={opt.price}
                              onChange={(e) => {
                                const next = [...vehicleOptions];
                                next[idx] = { ...next[idx], price: Number(e.target.value) || 0 };
                                setVehicleOptions(next);
                              }}
                              className="w-full min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 py-1 text-xs tabular-nums text-stone-900 dark:text-stone-100"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-2 flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1.5 text-xs text-stone-600 dark:text-stone-300 cursor-pointer">
                              <input
                                type="radio"
                                name="defaultVehicleOption"
                                checked={Boolean(opt.isDefault)}
                                onChange={() => {
                                  setVehicleOptions(
                                    vehicleOptions.map((item, i) => ({
                                      ...item,
                                      isDefault: i === idx,
                                    }))
                                  );
                                }}
                                className="accent-amber-600"
                              />
                              <span>Default</span>
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setVehicleOptions(vehicleOptions.filter((_, i) => i !== idx))
                              }
                              aria-label="Remove vehicle tier"
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: CONTENT & ITINERARY */}
            {activeTab === 'content' && (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Short Description
                  </label>
                  <textarea
                    rows={2}
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    placeholder="Concise summary displayed on tour cards and catalog search..."
                    className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Full Overview
                  </label>
                  <textarea
                    rows={5}
                    value={overview}
                    onChange={(e) => setOverview(e.target.value)}
                    placeholder="Detailed program overview displayed on the tour detail page..."
                    className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <StringListEditor
                    label="Highlights"
                    items={highlights}
                    placeholder="Add a key highlight..."
                    onChange={setHighlights}
                  />
                  <StringListEditor
                    label="Inclusions"
                    items={inclusions}
                    placeholder="Add an included item..."
                    onChange={setInclusions}
                  />
                  <StringListEditor
                    label="Exclusions"
                    items={exclusions}
                    placeholder="Add an excluded item..."
                    onChange={setExclusions}
                  />
                  <StringListEditor
                    label="Optional Extras"
                    items={optionalExtras}
                    placeholder="Add an optional add-on..."
                    onChange={setOptionalExtras}
                  />
                </div>

                {/* Structured Itinerary Steps */}
                <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Itinerary Steps ({itinerary.length})
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setItinerary([...itinerary, { title: `Stop ${itinerary.length + 1}`, description: '' }])
                      }
                      className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:border-amber-600 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Step</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {itinerary.map((step, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                            #{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={step.title}
                            onChange={(e) => {
                              const next = [...itinerary];
                              next[idx] = { ...next[idx], title: e.target.value };
                              setItinerary(next);
                            }}
                            placeholder="Day / Stop Title"
                            className="flex-1 min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-1.5 text-sm font-medium text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => moveItineraryStep(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Move step up"
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItineraryStep(idx, 1)}
                            disabled={idx === itinerary.length - 1}
                            aria-label="Move step down"
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setItinerary(itinerary.filter((_, i) => i !== idx))}
                            aria-label="Delete itinerary step"
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={step.description}
                          onChange={(e) => {
                            const next = [...itinerary];
                            next[idx] = { ...next[idx], description: e.target.value };
                            setItinerary(next);
                          }}
                          placeholder="Describe the visits, meals, and timing..."
                          className="w-full rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: MEDIA & RELATED */}
            {activeTab === 'media' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div className="md:col-span-2 space-y-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                        Main Image URL or Local Path
                      </label>
                      <input
                        type="text"
                        value={mainImage}
                        onChange={(e) => setMainImage(e.target.value)}
                        placeholder="/images/tours/... or https://..."
                        className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm font-mono text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                        Quick Pick from Existing Verified Assets
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            setMainImage(e.target.value);
                          }
                        }}
                        className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                      >
                        <option value="">Choose an existing tour image...</option>
                        {QUICK_LOCAL_IMAGES.map((img) => (
                          <option key={img.path} value={img.path}>
                            {img.label} ({img.path})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                      Preview
                    </span>
                    <div className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800">
                      {mainImage ? (
                        <img
                          src={mainImage}
                          alt="Tour preview"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src = '/images/placeholder-tour.svg';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-stone-400">
                          No Image
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <StringListEditor
                  label="Gallery Images"
                  items={images}
                  placeholder="/images/tours/... or https://..."
                  onChange={setImages}
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                    Related Tour Slugs (Comma-Separated)
                  </label>
                  <input
                    type="text"
                    value={relatedSlugsText}
                    onChange={(e) => setRelatedSlugsText(e.target.value)}
                    placeholder="slug-one, slug-two"
                    className="w-full min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm font-mono text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60">
            <span className="text-xs text-stone-500 dark:text-stone-400 hidden sm:inline">
              Changes update the live website catalog and Mahmod concierge immediately.
            </span>
            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="min-h-[42px] px-4 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] px-5 inline-flex items-center gap-2 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Tour'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
