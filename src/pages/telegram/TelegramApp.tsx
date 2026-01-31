import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

// Telegram WebApp types
declare global {
  interface Window {
    Telegram?: {
      WebApp: any;
    };
  }
}

interface TelegramUser {
  _id: string;
  firstName: string;
  fatherName?: string;
  grandfatherName?: string;
  phone: string;
  role: string;
  walletDebt?: number;
  fin?: string;
  isPhoneVerified?: boolean;
}

interface Service {
  _id: string;
  name: string;
  subCity: string;
  woreda: string;
  category: string;
  bookingFee: number;
  address?: string;
  deskCount?: number;
  slotInterval?: number;
}

interface Appointment {
  _id: string;
  queueNumber: number;
  appointmentDate: string;
  status: string;
  serviceId: {
    name: string;
    subCity: string;
    woreda: string;
  };
}

export default function TelegramApp() {
  const { t } = useTranslation();
  const [tg, setTg] = useState<any>(null);
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [phone, setPhone] = useState('');
  const [isLinked, setIsLinked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [services, setServices] = useState<Service[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedSubCity, setSelectedSubCity] = useState('');
  const [selectedWoreda, setSelectedWoreda] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<Array<{time: string; available: boolean; capacity: number; booked: number}>>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [view, setView] = useState<'services' | 'booking' | 'appointments'>('services');

  useEffect(() => {
    // Initialize Telegram WebApp
    const telegram = window.Telegram?.WebApp;
    if (!telegram) {
      setError('Please open this app from Telegram');
      setLoading(false);
      return;
    }

    telegram.ready();
    telegram.expand();
    telegram.MainButton.hide();
    setTg(telegram);

    // Check if already linked
    checkLinkStatus(telegram.initData);
  }, []);

  const checkLinkStatus = async (initData: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/user-info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData })
      });

      if (!response.ok) {
        throw new Error('Failed to check link status');
      }

      const data = await response.json();

      if (data.linkedUser) {
        setIsLinked(true);
        setUser(data.linkedUser);
        loadServices();
        loadAppointments(initData);
      }
    } catch (error: any) {
      console.error('Check link error:', error);
      setError('Failed to check account status');
    } finally {
      setLoading(false);
    }
  };

  const handleLinkAccount = async () => {
    if (!phone || !tg) return;

    // Validate Ethiopian phone number format: 10 digits starting with 09 or 07
    const normalizedPhone = phone.trim();

    if (normalizedPhone.length !== 10) {
      setError('የስልክ ቁጥር 10 አሃዞች መሆን አለበት • Phone number must be 10 digits\n\nምሳሌ • Example: 0912345678');
      tg.showAlert('⚠️ ልክ ያልሆነ ቁጥር • Invalid phone number!\n\n10 አሃዞች መሆን አለበት።');
      return;
    }

    if (!normalizedPhone.startsWith('09') && !normalizedPhone.startsWith('07')) {
      setError('የስልክ ቁጥር በ09 ወይም በ07 መጀመር አለበት • Phone number must start with 09 or 07\n\nምሳሌ • Example: 0912345678 or 0711223344');
      tg.showAlert('⚠️ ልክ ያልሆነ ቁጥር • Invalid phone number!\n\nበ09 ወይም በ07 መጀመር አለበት።');
      return;
    }

    if (!/^\d{10}$/.test(normalizedPhone)) {
      setError('የስልክ ቁጥር ቁጥሮች ብቻ መያዝ አለበት • Phone number must contain only digits\n\nምሳሌ • Example: 0912345678');
      tg.showAlert('⚠️ ልክ ያልሆነ ቁጥር • Invalid phone number!');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/link-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: tg.initData,
          phone: normalizedPhone
        })
      });

      const data = await response.json();

      if (response.ok) {
        setIsLinked(true);
        setUser(data.user);
        tg.showAlert('✅ Account linked successfully!');
        loadServices();
        loadAppointments(tg.initData);
      } else {
        // Handle specific error cases
        if (data.message === 'ACCOUNT_NOT_FOUND' || data.requiresWebRegistration) {
          setError('ACCOUNT_NOT_FOUND');
          tg.showAlert('⚠️ Account not found!\n\nPlease register on the web first with your Fayda ID.');
        } else if (data.message === 'FIN_NOT_VERIFIED' || data.requiresFIN) {
          setError('FIN_NOT_VERIFIED');
          tg.showAlert('⚠️ FIN verification required!\n\nPlease verify your Fayda ID on the web first.');
        } else {
          setError(data.error || data.message || 'Failed to link account');
          tg.showAlert('❌ ' + (data.error || data.message || 'Failed to link account'));
        }
      }
    } catch (error: any) {
      const errorMsg = error.message || 'Network error. Please try again.';
      setError(errorMsg);
      tg?.showAlert('❌ ' + errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const loadServices = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedSubCity) params.append('subCity', selectedSubCity);
      if (selectedWoreda) params.append('woreda', selectedWoreda);
      if (selectedCategory) params.append('category', selectedCategory);

      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/services?${params}`);

      if (!response.ok) {
        throw new Error('Failed to load services');
      }

      const data = await response.json();
      setServices(data.services || []);
    } catch (error: any) {
      console.error('Load services error:', error);
      tg?.showAlert('Failed to load services');
    }
  };

  const loadAppointments = async (initData: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/my-appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData })
      });

      if (response.ok) {
        const data = await response.json();
        setAppointments(data.appointments || []);
      }
    } catch (error: any) {
      console.error('Load appointments error:', error);
    }
  };

  useEffect(() => {
    if (isLinked) {
      loadServices();
    }
  }, [selectedSubCity, selectedWoreda, selectedCategory, isLinked]);

  const handleSelectService = (service: Service) => {
    setSelectedService(service);
    setView('booking');

    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setSelectedDate(tomorrow.toISOString().slice(0, 10));
    setSelectedTime('');

    // Load available slots for tomorrow
    loadAvailableSlots(service._id, tomorrow.toISOString().slice(0, 10));
  };

  const loadAvailableSlots = async (serviceId: string, date: string) => {
    try {
      setLoadingSlots(true);
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/telegram/available-slots?serviceId=${serviceId}&date=${date}`
      );

      if (response.ok) {
        const data = await response.json();
        setAvailableSlots(data.availableSlots || []);
      } else {
        setAvailableSlots([]);
      }
    } catch (error: any) {
      console.error('Load slots error:', error);
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setSelectedTime('');
    if (selectedService) {
      loadAvailableSlots(selectedService._id, date);
    }
  };

  const handleBookNow = async () => {
    if (!selectedService || !selectedDate || !selectedTime || !tg) return;

    try {
      setBookingLoading(true);
      setError('');

      // Combine date and time
      const [hours, minutes] = selectedTime.split(':');
      const appointmentDateTime = new Date(selectedDate);
      appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/initialize-booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: tg.initData,
          serviceId: selectedService._id,
          appointmentDate: appointmentDateTime.toISOString()
        })
      });

      const data = await response.json();

      if (response.ok) {
        // Payment invoice sent via Telegram natively
        // User will see the invoice in their Telegram chat
        tg.showAlert(`✅ ${data.message}\n\nPlease check your Telegram messages to complete payment.`);

        // Go back to services list
        setView('services');
        setSelectedService(null);

        // Reload appointments after a delay to show new booking once paid
        setTimeout(() => {
          loadAppointments(tg.initData);
        }, 3000);
      } else {
        // Handle FIN verification requirement
        if (data.message === 'FIN_VERIFICATION_REQUIRED' || data.requiresFIN) {
          setError('FIN_VERIFICATION_REQUIRED');
          tg.showAlert('⚠️ FIN verification required!\n\nPlease verify your Fayda ID on the web before booking.');
          setView('services'); // Go back to services
        } else {
          setError(data.error || data.message || 'Failed to initialize booking');
          tg.showAlert('❌ ' + (data.error || data.message || 'Failed to initialize booking'));
        }
      }
    } catch (error: any) {
      const errorMsg = error.message || 'Failed to book appointment';
      setError(errorMsg);
      tg.showAlert('❌ ' + errorMsg);
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--tg-theme-bg-color)]">
        <div className="text-center">
          <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <div className="mt-4 text-[var(--tg-theme-text-color)]">{t('loading') || 'Loading...'}</div>
        </div>
      </div>
    );
  }

  if (error && !isLinked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--tg-theme-bg-color)]">
        <div className="text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <div className="text-[var(--tg-theme-text-color)] text-lg">{error}</div>
        </div>
      </div>
    );
  }

  if (!isLinked) {
    // Link phone screen - Bilingual welcome
    return (
      <div className="min-h-screen p-6 bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="max-w-md mx-auto">
          {/* Hero Section */}
          <div className="text-center mb-8 animate-fade-in">
            <div className="mb-4">
              <div className="text-6xl mb-3">🎯</div>
              <h1 className="text-4xl font-bold mb-2">
                <span className="bg-gradient-to-r from-blue-500 to-purple-600 bg-clip-text text-transparent">ተራ</span>
              </h1>
              <p className="text-2xl font-semibold mb-2">Tera Queue</p>
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium">ወረፊትን ዝለል! • Skip the line!</p>
              <p className="text-sm opacity-70">ቀጠሮህን አስቀድመህ ይዝ • Book your spot ahead</p>
            </div>
          </div>

          {/* Link Account Card */}
          <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-3xl p-6 shadow-2xl border border-[var(--tg-theme-hint-color)]/20">
            <div className="mb-6">
              <h2 className="text-xl font-bold mb-1">📱 ስልክህን አገናኝ</h2>
              <h3 className="text-lg font-semibold mb-2 opacity-90">Link Your Phone</h3>
              <p className="text-sm opacity-70 leading-relaxed">
                የስልክ ቁጥርህን በማገናኘት ቀጠሮ ይዝና ማሳወቂያዎችን ተቀበል።<br/>
                <span className="opacity-60">Connect to start booking and get notifications.</span>
              </p>
            </div>

            {error && (
              <div className="mb-4 p-5 bg-gradient-to-br from-orange-50 to-red-50 border-2 border-orange-300/50 rounded-2xl">
                <div className="flex items-start gap-3 mb-3">
                  <span className="text-3xl">⚠️</span>
                  <div className="flex-1">
                    {error === 'ACCOUNT_NOT_FOUND' ? (
                      <>
                        <p className="text-orange-800 font-bold mb-1">መለያ አልተገኘም • Account Not Found</p>
                        <p className="text-orange-700 text-sm leading-relaxed mb-3">
                          በዚህ ስልክ ቁጥር የተመዘገበ መለያ የለም። እባክዎ በድረ-ገጻችን ላይ በመጀመሪያ ይመዝገቡ።
                        </p>
                        <p className="text-orange-600 text-xs leading-relaxed mb-3">
                          No account found with this phone number. Please register on our website first.
                        </p>
                      </>
                    ) : error === 'FIN_NOT_VERIFIED' ? (
                      <>
                        <p className="text-orange-800 font-bold mb-1">FIN ማረጋገጫ ያስፈልጋል • FIN Verification Required</p>
                        <p className="text-orange-700 text-sm leading-relaxed mb-3">
                          የእርስዎ መለያ የፋይዳ መታወቂያ (FIN) ማረጋገጫ ያስፈልገዋል።
                        </p>
                        <p className="text-orange-600 text-xs leading-relaxed mb-3">
                          Your account needs Fayda ID (FIN) verification before linking to Telegram.
                        </p>
                      </>
                    ) : (
                      <p className="text-red-500 text-sm font-medium leading-relaxed whitespace-pre-line">{error}</p>
                    )}
                  </div>
                </div>

                {(error === 'ACCOUNT_NOT_FOUND' || error === 'FIN_NOT_VERIFIED') && (
                  <a
                    href="https://teraye.com/fin-auth"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full py-4 px-5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold text-center shadow-lg hover:shadow-xl transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <span>🌐</span>
                      <span>በድረ-ገጽ ይመዝገቡ • Register on Website</span>
                      <span>→</span>
                    </div>
                    <div className="text-xs mt-2 opacity-90">teraye.com/fin-auth</div>
                  </a>
                )}
              </div>
            )}

            <div className="mb-6">
              <label className="block text-sm font-semibold mb-3">
                <span className="block mb-1">የስልክ ቁጥር • Phone Number</span>
              </label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-xl">📞</div>
                <input
                  type="tel"
                  placeholder="09__ ___ ___"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 rounded-2xl border-2 bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)] border-[var(--tg-theme-hint-color)] focus:border-[var(--tg-theme-button-color)] outline-none transition-all text-lg"
                />
              </div>
              <p className="text-xs opacity-60 mt-2 text-center">
                🇪🇹 የኢትዮጵያ ቅርጸት • 10 digits starting with 09 or 07<br/>
                ምሳሌ • Example: 0912345678 or 0711223344
              </p>
            </div>

            <button
              onClick={handleLinkAccount}
              disabled={!phone || loading}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] font-bold text-lg shadow-xl hover:shadow-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin">⏳</span>
                  <span>በማገናኘት ላይ... • Linking...</span>
                </span>
              ) : (
                <span>አገናኝ • Link Account</span>
              )}
            </button>
          </div>

          {/* Trust Indicators */}
          <div className="mt-6 space-y-2">
            <div className="text-center text-xs opacity-70 space-y-1">
              <p className="flex items-center justify-center gap-2">
                <span>🔒</span>
                <span>በቴሌግራም የተጠበቀ • Secured by Telegram</span>
              </p>
              <p className="flex items-center justify-center gap-2">
                <span>🛡️</span>
                <span>መረጃህ የተመሰጠረ ነው • Your data is encrypted</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Booking form view - Bilingual
  if (view === 'booking' && selectedService) {
    return (
      <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="bg-gradient-to-br from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] p-5 shadow-2xl">
          <button
            onClick={() => {
              setView('services');
              setSelectedService(null);
            }}
            className="mb-3 text-sm font-semibold flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <span>←</span>
            <span>ተመለስ • Back to Services</span>
          </button>
          <h1 className="text-xl font-bold mb-1">{selectedService.name}</h1>
          <p className="text-sm opacity-90 flex items-center gap-2">
            <span>📍</span>
            <span>{selectedService.subCity}, ወረዳ•Woreda {selectedService.woreda}</span>
          </p>
        </div>

        <div className="p-5 max-w-2xl mx-auto">
          {error && (
            <div className="mb-4 p-5 bg-gradient-to-br from-orange-50 to-red-50 border-2 border-orange-300/50 rounded-2xl">
              <div className="flex items-start gap-3 mb-3">
                <span className="text-3xl">⚠️</span>
                <div className="flex-1">
                  {error === 'FIN_VERIFICATION_REQUIRED' ? (
                    <>
                      <p className="text-orange-800 font-bold mb-1">FIN ማረጋገጫ ያስፈልጋል • FIN Verification Required</p>
                      <p className="text-orange-700 text-sm leading-relaxed mb-3">
                        ቀጠሮ ለመያዝ የፋይዳ መታወቂያ (FIN) ማረጋገጫ ያስፈልጋል።
                      </p>
                      <p className="text-orange-600 text-xs leading-relaxed">
                        FIN verification is required before you can book appointments.
                      </p>
                    </>
                  ) : (
                    <p className="text-red-500 text-sm font-medium leading-relaxed whitespace-pre-line">{error}</p>
                  )}
                </div>
              </div>

              {error === 'FIN_VERIFICATION_REQUIRED' && (
                <a
                  href="https://teraye.com/fin-auth"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full py-4 px-5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold text-center shadow-lg hover:shadow-xl transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>🔐</span>
                    <span>FIN ያረጋግጡ • Verify FIN</span>
                    <span>→</span>
                  </div>
                  <div className="text-xs mt-2 opacity-90">teraye.com/fin-auth</div>
                </a>
              )}
            </div>
          )}

          <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-3xl p-6 mb-4 shadow-xl border border-[var(--tg-theme-hint-color)]/20">
            <h2 className="text-lg font-bold mb-5 flex items-center gap-2">
              <span className="text-2xl">📅</span>
              <span>ቀንና ሰዓት ምረጥ • Select Date & Time</span>
            </h2>

            {/* Date Selection */}
            <div className="mb-5">
              <label className="block text-sm font-semibold mb-3">
                📆 ቀን ምረጥ • Select Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                min={new Date().toISOString().slice(0, 10)}
                className="w-full p-4 rounded-2xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-[var(--tg-theme-text-color)] focus:border-[var(--tg-theme-button-color)] outline-none transition-all text-base font-medium"
              />
            </div>

            {/* Time Slots - Bilingual */}
            <div className="mb-5">
              <label className="block text-sm font-semibold mb-3">
                🕐 ሰዓት ምረጥ • Select Time Slot
              </label>

              {loadingSlots ? (
                <div className="text-center py-12 bg-[var(--tg-theme-bg-color)] rounded-2xl">
                  <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent mb-3"></div>
                  <p className="text-sm font-medium">በመጫን ላይ... • Loading slots...</p>
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="text-center py-12 bg-[var(--tg-theme-bg-color)] rounded-2xl border-2 border-dashed border-[var(--tg-theme-hint-color)]/30">
                  <div className="text-5xl mb-3">📅</div>
                  <p className="font-semibold mb-1">ባለው ቀን ክፍት የሆነ ሰዓት የለም</p>
                  <p className="opacity-70 text-sm mb-1">No available slots for this date</p>
                  <p className="text-xs opacity-50">ሌላ ቀን ይምረጡ • Please select another date</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-72 overflow-y-auto p-1">
                  {availableSlots.map((slot) => (
                    <button
                      key={slot.time}
                      onClick={() => setSelectedTime(slot.time)}
                      disabled={!slot.available}
                      className={`p-3 rounded-xl text-sm font-bold transition-all transform ${
                        selectedTime === slot.time
                          ? 'bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-xl scale-110 ring-2 ring-green-400'
                          : slot.available
                          ? 'bg-[var(--tg-theme-bg-color)] hover:bg-[var(--tg-theme-button-color)]/20 border-2 border-[var(--tg-theme-hint-color)] hover:scale-105'
                          : 'bg-[var(--tg-theme-bg-color)] opacity-30 cursor-not-allowed border border-[var(--tg-theme-hint-color)]/20'
                      }`}
                    >
                      <div>{slot.time}</div>
                      {!slot.available && (
                        <div className="text-xs mt-1 font-normal">ተሞልቷል•Full</div>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {selectedTime && (
                <div className="mt-4 p-4 bg-green-500/10 border-2 border-green-500/30 rounded-2xl">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">✓</span>
                    <div className="flex-1">
                      <p className="text-green-700 font-bold text-sm mb-1">የተመረጠ ሰዓት • Selected Time</p>
                      <p className="text-green-600 font-semibold">
                        {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                        {' @ '}{selectedTime}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Summary - Bilingual */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-4 bg-[var(--tg-theme-bg-color)] rounded-2xl border border-[var(--tg-theme-hint-color)]/30">
                <div className="text-xs opacity-70 mb-1">የማስያዣ ክፍያ • Booking Fee</div>
                <div className="text-xl font-bold flex items-baseline gap-1">
                  <span>{selectedService.bookingFee}</span>
                  <span className="text-sm">ብር•Br</span>
                </div>
              </div>
              {user?.walletDebt && user.walletDebt > 0 && (
                <div className="p-4 bg-red-50 rounded-2xl border-2 border-red-200">
                  <div className="text-xs opacity-70 mb-1">የተበደረ • Your Debt</div>
                  <div className="text-xl font-bold text-red-600 flex items-baseline gap-1">
                    <span>+{user.walletDebt}</span>
                    <span className="text-sm">ብር•Br</span>
                  </div>
                </div>
              )}
            </div>

            {user?.walletDebt && user.walletDebt > 0 && (
              <div className="mb-4 p-4 bg-yellow-500/10 border-2 border-yellow-500/30 rounded-2xl">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">💡</span>
                  <div className="flex-1">
                    <p className="text-yellow-700 font-semibold text-sm">
                      ጠቅላላ ክፍያ • Total Payment
                    </p>
                    <p className="text-yellow-600 font-bold text-lg">
                      {selectedService.bookingFee + user.walletDebt} ብር • Birr
                    </p>
                    <p className="text-xs opacity-70 mt-1">(የተበደረን ጨምሮ • including debt)</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleBookNow}
            disabled={!selectedDate || !selectedTime || bookingLoading}
            className="w-full py-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold text-lg shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            {bookingLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="animate-spin">⏳</span>
                <span>በመላክ ላይ... • Sending...</span>
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <span>💳</span>
                <span>የክፍያ ደረሰኝ ላክ • Send Payment Invoice</span>
              </span>
            )}
          </button>

          <div className="mt-4 text-center space-y-2">
            <p className="text-xs opacity-60 flex items-center justify-center gap-2">
              <span>📨</span>
              <span>የክፍያ ደረሰኙ ወደ ቴሌግራም ይላካል • Invoice sent to your Telegram</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Appointments view - Bilingual
  if (view === 'appointments') {
    return (
      <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="bg-gradient-to-br from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] p-5 shadow-2xl">
          <button
            onClick={() => setView('services')}
            className="mb-3 text-sm font-semibold flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <span>←</span>
            <span>ተመለስ • Back</span>
          </button>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span>📅</span>
            <span>የእኔ ቀጠሮዎች • My Appointments</span>
          </h1>
        </div>

        <div className="p-5 max-w-2xl mx-auto">
          {appointments.length === 0 ? (
            <div className="text-center py-16 bg-[var(--tg-theme-secondary-bg-color)] rounded-3xl shadow-xl border border-[var(--tg-theme-hint-color)]/20">
              <div className="text-6xl mb-4">📅</div>
              <p className="text-lg font-semibold mb-1">ምንም ቀጠሮ የለም</p>
              <p className="opacity-70 mb-6">No upcoming appointments</p>
              <button
                onClick={() => setView('services')}
                className="px-8 py-4 bg-gradient-to-r from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] rounded-2xl font-bold shadow-xl hover:shadow-2xl transition-all transform hover:scale-105"
              >
                አሁኑኑ ይዘ • Book Now
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map((apt) => (
                <div
                  key={apt._id}
                  className="bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-5 shadow-xl hover:shadow-2xl transition-all border border-[var(--tg-theme-hint-color)]/10"
                >
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-bold text-lg flex-1 leading-tight">{apt.serviceId.name}</h3>
                    <span className="bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg ml-2">
                      ተራ•#{String(apt.queueNumber).padStart(3, '0')}
                    </span>
                  </div>

                  <div className="space-y-2 mb-3">
                    <p className="text-sm flex items-center gap-2 opacity-90">
                      <span>📍</span>
                      <span className="font-medium">{apt.serviceId.subCity}, ወረዳ•Woreda {apt.serviceId.woreda}</span>
                    </p>
                    <p className="text-sm flex items-center gap-2 opacity-90">
                      <span>📅</span>
                      <span className="font-medium">
                        {new Date(apt.appointmentDate).toLocaleString('en-US', {
                          timeZone: 'Africa/Addis_Ababa',
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit'
                        })}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-3 py-2 rounded-full font-bold ${
                      apt.status === 'WAITING' ? 'bg-yellow-500/20 text-yellow-700' :
                      apt.status === 'SERVING' ? 'bg-green-500/20 text-green-700' :
                      apt.status === 'COMPLETED' ? 'bg-blue-500/20 text-blue-700' :
                      'bg-gray-500/20 text-gray-700'
                    }`}>
                      {apt.status === 'WAITING' ? '⏳ በመጠባበቅ ላይ • Waiting' :
                       apt.status === 'SERVING' ? '🔔 በአገልግሎት ላይ • Serving' :
                       apt.status === 'COMPLETED' ? '✅ ተጠናቋል • Completed' :
                       apt.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Services list view (main)
  // Note: TypeScript narrows the view type here since booking and appointments
  // were already handled above, so we assert the full type for UI comparisons
  const currentView = view as 'services' | 'booking' | 'appointments';

  return (
    <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
      {/* Header - Bilingual Welcome */}
      <div className="bg-gradient-to-br from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] p-6 shadow-2xl">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-4xl">👋</span>
            <div>
              <h1 className="text-xl font-bold">እንኳን ደህና መጣህ • Welcome!</h1>
              <p className="text-lg font-semibold">{user?.firstName}</p>
            </div>
          </div>
          <p className="text-sm opacity-90 flex items-center gap-2">
            <span>📞</span>
            <span>{user?.phone}</span>
          </p>
          {user?.walletDebt !== undefined && user.walletDebt > 0 && (
            <div className="mt-3 text-sm bg-red-500/20 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-red-300/30">
              <span>💰</span>
              <span>የተበደረ • Debt: {user.walletDebt} ብር • Birr</span>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Navigation - Bilingual Tabs */}
        <div className="flex gap-3 mb-6 p-1 bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl">
          <button
            onClick={() => setView('services')}
            className={`flex-1 py-3 px-4 rounded-xl font-semibold transition-all transform ${
              currentView === 'services'
                ? 'bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] shadow-lg scale-105'
                : 'hover:bg-[var(--tg-theme-bg-color)]'
            }`}
          >
            <div className="flex flex-col items-center gap-1">
              <span className="text-xl">🏢</span>
              <span className="text-xs">አገልግሎቶች • Services</span>
            </div>
          </button>
          <button
            onClick={() => setView('appointments')}
            className={`flex-1 py-3 px-4 rounded-xl font-semibold transition-all transform relative ${
              currentView === 'appointments'
                ? 'bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] shadow-lg scale-105'
                : 'hover:bg-[var(--tg-theme-bg-color)]'
            }`}
          >
            <div className="flex flex-col items-center gap-1">
              <span className="text-xl">📅</span>
              <span className="text-xs">ቀጠሮዎች • Bookings</span>
              {appointments.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                  {appointments.length}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Filters - Bilingual */}
        <div className="mb-6 bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-5 shadow-xl border border-[var(--tg-theme-hint-color)]/20">
          <h2 className="text-base font-bold mb-4 flex items-center gap-2">
            <span className="text-2xl">🔍</span>
            <span>አጣራ • Filter Services</span>
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-2 opacity-80">
                  ክልል • Sub City
                </label>
                <select
                  value={selectedSubCity}
                  onChange={(e) => setSelectedSubCity(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-sm focus:border-[var(--tg-theme-button-color)] outline-none transition-all"
                >
                  <option value="">ሁሉም • All</option>
                  <option value="Addis Ketema">አዲስ ከተማ • Addis Ketema</option>
                  <option value="Akaky Kaliti">አቃቂ ቃሊቲ • Akaky Kaliti</option>
                  <option value="Arada">አራዳ • Arada</option>
                  <option value="Bole">ቦሌ • Bole</option>
                  <option value="Gullele">ጉለሌ • Gullele</option>
                  <option value="Kirkos">ቂርቆስ • Kirkos</option>
                  <option value="Kolfe Keranio">ኮልፌ ቀራኒዮ • Kolfe Keranio</option>
                  <option value="Lideta">ልደታ • Lideta</option>
                  <option value="Nifas Silk-Lafto">ንፋስ ስልክ ላፍቶ • Nifas Silk-Lafto</option>
                  <option value="Yeka">የካ • Yeka</option>
                  <option value="Lemi Kura">ለሚ ኩራ • Lemi Kura</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-2 opacity-80">
                  ወረዳ • Woreda
                </label>
                <select
                  value={selectedWoreda}
                  onChange={(e) => setSelectedWoreda(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-sm focus:border-[var(--tg-theme-button-color)] outline-none transition-all"
                >
                  <option value="">ሁሉም • All</option>
                  <option value="01">01</option>
                  <option value="02">02</option>
                  <option value="03">03</option>
                  <option value="04">04</option>
                  <option value="05">05</option>
                  <option value="06">06</option>
                  <option value="07">07</option>
                  <option value="08">08</option>
                  <option value="09">09</option>
                  <option value="10">10</option>
                  <option value="11">11</option>
                  <option value="12">12</option>
                  <option value="13">13</option>
                  <option value="14">14</option>
                  <option value="15">15</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-2 opacity-80">
                ምድብ • Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full p-3 rounded-xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-sm focus:border-[var(--tg-theme-button-color)] outline-none transition-all"
              >
                <option value="">ሁሉም • All Categories</option>
                <option value="PASSPORT_IMMIGRATION">🛂 ፓስፖርትና ስደት • Passport & Immigration</option>
                <option value="TRANSPORT_VEHICLES">🚗 መጓጓዣና ተሽከርካሪዎች • Transport & Vehicles</option>
                <option value="CIVIL_REGISTRATION">📋 የሲቪል ምዝገባ • Civil Registration</option>
                <option value="TAX_REVENUE">💰 ግብርና ገቢ • Tax & Revenue</option>
                <option value="MAJOR_HOSPITALS">🏥 ትላልቅ ሆስፒታሎች • Major Hospitals</option>
                <option value="BUSINESS_TRADE">💼 ንግድና ንግድ • Business & Trade</option>
                <option value="BANKING_FINANCE">🏦 ባንክና ፋይናንስ • Banking & Finance</option>
                <option value="EMBASSY_CONSULAR">🏛️ ኤምባሲና ቆንስላ • Embassy & Consular</option>
                <option value="LEGAL_NOTARY">⚖️ ህጋዊና ኖታሪ • Legal & Notary</option>
                <option value="LAND_PROPERTY">🏘️ መሬትና ንብረት • Land & Property</option>
                <option value="OTHER">📦 ሌላ • Other</option>
              </select>
            </div>
          </div>
        </div>

        {/* Services List - Bilingual */}
        <div>
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            <span className="text-2xl">🏢</span>
            <span>የሚገኙ አገልግሎቶች • Available Services</span>
          </h2>

          {services.length === 0 ? (
            <div className="text-center py-16 bg-[var(--tg-theme-secondary-bg-color)] rounded-3xl border-2 border-dashed border-[var(--tg-theme-hint-color)]/30">
              <div className="text-6xl mb-4">🔍</div>
              <p className="text-base font-semibold mb-1">አገልግሎት አልተገኘም</p>
              <p className="opacity-70 mb-1">No services found</p>
              <p className="text-sm opacity-50">ፍለጋህን ለውጥ • Try adjusting your filters</p>
            </div>
          ) : (
            <div className="space-y-4">
              {services.map((service) => (
                <div
                  key={service._id}
                  className="bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-5 shadow-lg hover:shadow-2xl transition-all transform hover:scale-[1.02] border border-[var(--tg-theme-hint-color)]/10"
                >
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-bold text-lg flex-1 leading-tight">{service.name}</h3>
                    <span className="bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg flex items-center gap-1 whitespace-nowrap ml-2">
                      <span>{service.bookingFee}</span>
                      <span className="text-xs">ብር•Br</span>
                    </span>
                  </div>

                  <div className="space-y-2 text-sm mb-4">
                    <p className="flex items-center gap-2 opacity-90">
                      <span>📍</span>
                      <span className="font-medium">{service.subCity}, ወረዳ•Woreda {service.woreda}</span>
                    </p>
                    {service.category && (
                      <p className="flex items-center gap-2 opacity-80">
                        <span>🏷️</span>
                        <span>{service.category}</span>
                      </p>
                    )}
                    {service.address && (
                      <p className="flex items-center gap-2 text-xs opacity-60">
                        <span>📧</span>
                        <span>{service.address}</span>
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => handleSelectService(service)}
                    className="w-full py-3 bg-gradient-to-r from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] rounded-xl font-bold hover:shadow-xl transition-all transform hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <span>አሁኑኑ ይዘ • Book Now</span>
                    <span>→</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer - Bilingual */}
        <div className="mt-8 mb-4 text-center">
          <div className="inline-block bg-[var(--tg-theme-secondary-bg-color)] px-6 py-4 rounded-2xl border border-[var(--tg-theme-hint-color)]/20">
            <p className="text-xs font-semibold mb-2 opacity-70">
              በተራ የወረፊት አስተዳደር ስርዓት የተጎለበተ
            </p>
            <p className="text-xs font-medium opacity-60 mb-2">
              Powered by Tera Queue Management System
            </p>
            <p className="text-xs opacity-50 flex items-center justify-center gap-2">
              <span>🤖</span>
              <span>Telegram Mini App</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}